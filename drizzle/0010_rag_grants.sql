-- Custom SQL migration: least-privilege read-only grants for shared Hybrid RAG reference table
REVOKE ALL ON TABLE "rag_chunks" FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON SEQUENCE "rag_chunks_id_seq" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT ON TABLE "rag_chunks" TO intercept_app;
