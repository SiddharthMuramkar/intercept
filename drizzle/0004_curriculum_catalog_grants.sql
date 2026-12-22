-- Custom SQL migration: least-privilege read-only grants for curriculum catalog tables
REVOKE ALL ON TABLE "concepts" FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON TABLE "misconceptions" FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON TABLE "assessment_items" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT ON TABLE "concepts" TO intercept_app;
--> statement-breakpoint
GRANT SELECT ON TABLE "misconceptions" TO intercept_app;
--> statement-breakpoint
GRANT SELECT ON TABLE "assessment_items" TO intercept_app;
