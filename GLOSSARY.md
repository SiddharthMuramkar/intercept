# Intercept

Interactive coaching and exam-preparation platform for the Anthropic Claude Certified Architect – Foundations (CCAR-F) certification.

## Language

**Learner**:
An authenticated user preparing for the CCAR-F certification in Intercept.
_Avoid_: Student, customer, account, user

**Exam Domain**:
One of the five weighted content areas defined in the official Anthropic CCAR-F Exam Guide.
_Avoid_: Category, track, pillar

**Task Statement**:
One of the 30 official numbered competencies in the Anthropic CCAR-F Exam Guide (grouped under the five **Exam Domains**), each defining specific testable knowledge and skills.
_Avoid_: Objective, learning goal, subtopic, skill item

**Exam Scenario**:
One of the six production contexts in the official CCAR-F Exam Guide that frame scenario-based exam questions.
_Avoid_: Case study, prompt, vignette

**Topic**:
A major curriculum unit organized around an **Exam Domain** or cross-cutting **Exam Scenario** set, composed of alternating **Lessons** and **Tests**.
_Avoid_: Course, chapter, module, unit

**Lesson**:
A guided interactive teaching session inside a **Topic**, pairing a left-pane **Widget** with right-pane instruction and **Tutor** coaching.
_Avoid_: Lecture, page, article, tutorial

**Test**:
A short scenario-based mastery check immediately following a **Lesson** that assesses comprehension and updates **Learner Memory**.
_Avoid_: Quiz, homework, exercise, exam

**Mock Exam**:
A full-length timed simulation of the CCAR-F exam (60 scenario-based questions across four sampled **Exam Scenarios** in 120 minutes).
_Avoid_: Practice test, final test

**Scenario Drill**:
A focused practice set targeting a single **Exam Scenario** or weak **Exam Domain** from a question pool isolated from readiness-bearing **Mock Exams**, with immediate distractor rationale and **Tutor** coaching.
_Avoid_: Mini-mock, practice drill, warm-up quiz

**Widget**:
A stateful interactive visualizer or sandbox in the left pane that lets a **Learner** manipulate and observe a CCAR-F concept hands-on inside a **Lesson**.
_Avoid_: Demo, prototype, component, diagram

**Tutor**:
The persistent AI coaching agent in the right pane that explains concepts, inspects **Widget** state, draws on **Learner Memory**, and searches live official documentation when needed.
_Avoid_: Chatbot, assistant, copilot

**Learner Memory**:
The persistent cross-session record of a **Learner**'s mastery, strengths, weak concepts, recurring misconceptions, and **Test** performance used to personalize **Tutor** coaching and review.
_Avoid_: User profile, chat history, progress log

**Runtime Note**:
A dated, primary-source-cited callout inside a **Lesson** or **Widget** highlighting where live Claude APIs or Claude Code diverge from CCAR-F v1.2 exam wording, strictly excluded from **Test** and **Mock Exam** grading.
_Avoid_: Footnote, errata, production tip, disclaimer

**Concept**:
An atomic CCAR-F skill or architectural rule mapped to an **Exam Domain** and **Task Statement** whose retention and decay are tracked individually in **Learner Memory**.
_Avoid_: Skill, node, objective, subtopic

**Misconception**:
A catalogued CCAR-F architectural trap or exam pitfall linked to **Test** distractors and tracked across **Tutor Sessions** in **Learner Memory** until verified remediated.
_Avoid_: Bug, mistake, weak spot, error tag

**Tutor Session**:
A scoped coaching conversation attached to a single **Lesson** or post-submission **Test**/**Mock Exam** debrief, initialized with a frozen **Learner Memory** snapshot.
_Avoid_: Chat, thread, conversation

**Strict Mock Exam**:
A readiness-bearing **Mock Exam** assembled exclusively from unseen items (zero prior exposure) across four sampled **Exam Scenarios**, producing a **Simulated Readiness Score**.
_Avoid_: Official mock, readiness exam, clean sitting

**Repeat Practice Mock**:
A full-length **Mock Exam** assembled after a **Learner** exhausts unseen **Mock Exam** stock, reusing exposed items and excluded from **Simulated Readiness Score** rollups.
_Avoid_: Retake mock, practice sitting, replay exam

**Simulated Readiness Score**:
A 100–1,000 readiness estimate derived exclusively from uncontaminated **Strict Mock Exams** (targeting 720+) and explicitly distinct from official Pearson VUE equating and continuous practice mastery.
_Avoid_: Predicted score, pass score, readiness grade

**Mastery Band**:
A discrete **Concept** proficiency tier (`unseen`, `fragile`, `developing`, `solid`, `exam_ready`) computed continuously from **Learner Memory** retention and accuracy across assessments.
_Avoid_: Skill level, mastery score, proficiency grade

**Assessment Item**:
An original single-select CCAR-F scenario multiple-choice question belonging exclusively to one disjoint pool (**Test**, **Scenario Drill**, or **Strict Mock Exam**), mapped to **Concepts**, **Misconceptions**, and distractor-by-distractor rationales.
_Avoid_: Question, MCQ, problem, quiz item

**Exam Blueprint**:
The versioned official Anthropic CCAR-F specification (currently v1.2) defining the weighted **Exam Domains**, **Task Statements**, **Exam Scenarios**, and out-of-scope boundaries that govern grading and **Simulated Readiness Score** validity.
_Avoid_: Syllabus, rubric, exam guide version, curriculum spec

**Distractor Archetype**:
One of the seven canonical CCAR-F wrong-answer trap patterns used to construct plausible **Assessment Item** distractors and diagnose recurring **Misconceptions**.
_Avoid_: Trap type, decoy category, wrong-answer pattern
