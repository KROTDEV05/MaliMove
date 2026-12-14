ALTER TABLE `patients` ADD `hn` text;--> statement-breakpoint
ALTER TABLE `patients` ADD `intake` text;--> statement-breakpoint
CREATE UNIQUE INDEX `patient_hn` ON `patients` (`owner`,`hn`);