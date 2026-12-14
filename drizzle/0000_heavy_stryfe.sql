CREATE TABLE `alerts` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`created` integer NOT NULL,
	`status` text NOT NULL,
	`device` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `pending` ON `alerts` (`owner`,`status`,`created`);--> statement-breakpoint
CREATE TABLE `attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`until` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `clinic` (
	`owner` text PRIMARY KEY NOT NULL,
	`salt` text NOT NULL,
	`initialized` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `patients` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`pin` text NOT NULL,
	`face` text,
	`created` integer NOT NULL,
	`plan` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `patient_pin` ON `patients` (`owner`,`pin`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`subject` text NOT NULL,
	`role` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `expires` ON `sessions` (`expires`);--> statement-breakpoint
CREATE TABLE `staff` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`role` text NOT NULL,
	`name` text NOT NULL,
	`username` text NOT NULL,
	`secret` text NOT NULL,
	`salt` text NOT NULL,
	`phone` text,
	`department` text,
	`license` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `staff_name` ON `staff` (`owner`,`username`);--> statement-breakpoint
CREATE TABLE `workouts` (
	`id` text PRIMARY KEY NOT NULL,
	`patient` text NOT NULL,
	`owner` text NOT NULL,
	`created` integer NOT NULL,
	`move` integer NOT NULL,
	`reps` integer NOT NULL,
	`goal` integer NOT NULL,
	`angle` real NOT NULL,
	`hold` real NOT NULL,
	`target` integer NOT NULL,
	`duration` integer NOT NULL,
	`mode` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `past_sessions` ON `workouts` (`owner`,`patient`,`created`);