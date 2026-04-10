DROP INDEX "workflows_user_id_slug_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "workflows_slug_unique" ON "workflows" USING btree ("slug");