import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../..");

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("backup and restore scripts exist, pass bash -n syntax check, and document single-host loss caveat", () => {
  const backupScriptPath = path.join(ROOT, "scripts/ops/backup-postgres.sh");
  const restoreScriptPath = path.join(ROOT, "scripts/ops/restore-drill.sh");

  assert.ok(fs.existsSync(backupScriptPath), "scripts/ops/backup-postgres.sh must exist");
  assert.ok(fs.existsSync(restoreScriptPath), "scripts/ops/restore-drill.sh must exist");

  // Must be executable
  fs.accessSync(backupScriptPath, fs.constants.X_OK);
  fs.accessSync(restoreScriptPath, fs.constants.X_OK);

  // Must pass bash syntax validation
  execFileSync("bash", ["-n", backupScriptPath], { stdio: "pipe" });
  execFileSync("bash", ["-n", restoreScriptPath], { stdio: "pipe" });

  const backupSrc = readRepoFile("scripts/ops/backup-postgres.sh");
  assert.match(
    backupSrc,
    /pg_dump\b.*-Fc|pg_dump\b.*--format=custom/,
    "must use custom-format pg_dump -Fc",
  );
  assert.match(
    backupSrc,
    /pg_dumpall\b.*--roles-only/,
    "must dump cluster roles with pg_dumpall --roles-only",
  );
  assert.match(backupSrc, /chmod 600/, "must enforce chmod 600 on backup artifacts");
  assert.match(
    backupSrc,
    /\/var\/backups\/intercept/,
    "default backup dir must be /var/backups/intercept outside Docker volumes",
  );
  assert.match(
    backupSrc,
    /single-host|total VPS/i,
    "must explicitly document single-host loss caveat",
  );
  assert.doesNotMatch(
    backupSrc,
    /\b(aws s3|rclone|s3cmd|b2-tools)\b/i,
    "must NOT configure off-VPS backup uploads",
  );
});

test("systemd, cron, docker log rotation, and ops runbook templates exist and follow VPS-only rules", () => {
  const backupService = readRepoFile("deploy/systemd/intercept-backup.service");
  const backupTimer = readRepoFile("deploy/systemd/intercept-backup.timer");
  const drillService = readRepoFile("deploy/systemd/intercept-restore-drill.service");
  const drillTimer = readRepoFile("deploy/systemd/intercept-restore-drill.timer");
  const cronTemplate = readRepoFile("deploy/cron/intercept-backup.cron");
  const daemonJson = JSON.parse(readRepoFile("deploy/docker/daemon.json.example"));
  const runbook = readRepoFile("deploy/OPS-RUNBOOK.md");

  assert.match(backupService, /backup-postgres\.sh/);
  assert.match(backupTimer, /OnCalendar=/);
  assert.match(drillService, /restore-drill\.sh/);
  assert.match(drillTimer, /OnCalendar=/);
  assert.match(cronTemplate, /backup-postgres\.sh/);
  assert.match(cronTemplate, /restore-drill\.sh/);

  assert.equal(daemonJson["log-driver"], "json-file");
  assert.equal(daemonJson["log-opts"]?.["max-size"], "10m");
  assert.equal(daemonJson["log-opts"]?.["max-file"], "3");

  assert.match(runbook, /\/var\/backups\/intercept/);
  assert.match(runbook, /single-host|disk loss/i);
  assert.match(runbook, /\/var\/lib\/postgresql/);
  assert.match(runbook, /flush_interval -1/);
});

test("real PG18 + pgvector disposable-container backup and restore drill verifies data, halfvec HNSW index, roles, and FORCE RLS", () => {
  const restoreScriptPath = path.join(ROOT, "scripts/ops/restore-drill.sh");
  const drillRunId = `drill-check-${Date.now()}-${process.pid}`;
  const tempBackupDir = fs.mkdtempSync(path.join(os.tmpdir(), "intercept-backup-check-"));

  try {
    // Seed an old synthetic backup (> retention) to prove rolling retention prunes stale files AFTER fresh backup succeeds
    const staleDump = path.join(tempBackupDir, "intercept-20200101T000000Z.dump");
    const staleRoles = path.join(tempBackupDir, "roles-20200101T000000Z.sql");
    fs.writeFileSync(staleDump, "stale-dump");
    fs.writeFileSync(staleRoles, "stale-roles");
    const oldTime = new Date("2020-01-01T00:00:00Z");
    fs.utimesSync(staleDump, oldTime, oldTime);
    fs.utimesSync(staleRoles, oldTime, oldTime);

    const output = execFileSync(
      "bash",
      [restoreScriptPath, "--self-test", "--keep-backup-dir", tempBackupDir],
      {
        cwd: ROOT,
        env: {
          ...process.env,
          DRILL_RUN_ID: drillRunId,
          BACKUP_RETENTION_DAYS: "14",
        },
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      },
    );

    assert.match(output, /RESTORE DRILL PASSED/, "drill must report explicit pass verdict");
    assert.match(output, /pgvector=1\.0\.0/, "drill must confirm pgvector 1.0.0 restored");
    assert.match(
      output,
      /hnsw_index_valid=true/,
      "drill must confirm halfvec HNSW index rebuilt and valid",
    );
    assert.match(
      output,
      /force_rls_verified=true/,
      "drill must confirm FORCE ROW LEVEL SECURITY verified under intercept_app",
    );

    // Verify stale 2020 files were pruned and fresh artifacts have chmod 600
    assert.equal(fs.existsSync(staleDump), false, "rolling retention must prune stale dump files");
    assert.equal(fs.existsSync(staleRoles), false, "rolling retention must prune stale role dumps");

    const files = fs.readdirSync(tempBackupDir);
    const dumps = files.filter((f) => f.endsWith(".dump"));
    const roles = files.filter((f) => f.endsWith(".sql"));
    const checksums = files.filter((f) => f.endsWith(".sha256"));
    assert.equal(dumps.length, 1, "exactly one fresh .dump file should remain");
    assert.equal(roles.length, 1, "exactly one fresh roles .sql file should remain");
    assert.equal(checksums.length, 1, "exactly one fresh .sha256 manifest should remain");

    for (const f of [...dumps, ...roles, ...checksums]) {
      const mode = fs.statSync(path.join(tempBackupDir, f)).mode & 0o777;
      assert.equal(mode, 0o600, `${f} must have 0600 permissions, got ${mode.toString(8)}`);
    }

    // Also verify existing-backup drill mode (`--backup-dir`) against the generated artifacts
    const existingDrillOutput = execFileSync(
      "bash",
      [restoreScriptPath, "--backup-dir", tempBackupDir],
      {
        cwd: ROOT,
        env: {
          ...process.env,
          DRILL_RUN_ID: `${drillRunId}-existing`,
        },
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    assert.match(existingDrillOutput, /RESTORE DRILL PASSED/);
    assert.match(existingDrillOutput, /valid_hnsw_indexes=1/);

    // Verify ZERO leaked containers from either drill run
    for (const runId of [drillRunId, `${drillRunId}-existing`]) {
      const leaked = execFileSync(
        "docker",
        ["ps", "-a", "-q", "--filter", `label=intercept-drill-run=${runId}`],
        { encoding: "utf8" },
      ).trim();
      assert.equal(
        leaked,
        "",
        `restore drill (${runId}) must stop and remove all disposable containers`,
      );
    }
  } finally {
    fs.rmSync(tempBackupDir, { recursive: true, force: true });
  }
});

test("backup-postgres.sh fails closed on invalid retention or failed dump without deleting existing backups or leaving temp files", () => {
  const backupScriptPath = path.join(ROOT, "scripts/ops/backup-postgres.sh");
  const tempBackupDir = fs.mkdtempSync(path.join(os.tmpdir(), "intercept-backup-fail-"));

  try {
    // Seed an older valid-looking backup that must NOT be pruned if a new backup fails
    const existingDump = path.join(tempBackupDir, "intercept-20200101T000000Z.dump");
    fs.writeFileSync(existingDump, "existing-backup");
    const oldTime = new Date("2020-01-01T00:00:00Z");
    fs.utimesSync(existingDump, oldTime, oldTime);

    // 1. Invalid retention days -> exits non-zero immediately
    const badRetention = spawnSync(
      "bash",
      [backupScriptPath, "--backup-dir", tempBackupDir, "--retention-days", "0"],
      { cwd: ROOT, encoding: "utf8" },
    );
    assert.notEqual(badRetention.status, 0, "must reject retention-days=0");
    assert.equal(
      fs.existsSync(existingDump),
      true,
      "must preserve existing backup on invalid args",
    );

    // 2. Non-existent container -> pg_dumpall fails, exits non-zero, preserves existing backup, leaves zero .tmp files
    const failedDump = spawnSync(
      "bash",
      [
        backupScriptPath,
        "--backup-dir",
        tempBackupDir,
        "--retention-days",
        "14",
        "--container",
        "intercept-nonexistent-container-for-failure-test",
      ],
      { cwd: ROOT, encoding: "utf8" },
    );
    assert.notEqual(
      failedDump.status,
      0,
      "must fail when target Postgres container is unreachable",
    );
    assert.equal(fs.existsSync(existingDump), true, "failed backup MUST NOT prune prior backups");
    const leftoverTmp = fs.readdirSync(tempBackupDir).filter((f) => f.includes(".tmp."));
    assert.deepEqual(leftoverTmp, [], "failed backup must clean up all .tmp.* partial files");
  } finally {
    fs.rmSync(tempBackupDir, { recursive: true, force: true });
  }
});
