import { sqliteTable, text, integer, real, uniqueIndex, index } from 'drizzle-orm/sqlite-core'

export const clinic = sqliteTable('clinic', {
  owner: text().primaryKey(), salt: text().notNull(), initialized: integer().notNull().default(0),
})
export const staff = sqliteTable('staff', {
  id: text().primaryKey(), owner: text().notNull(), role: text().notNull(), name: text().notNull(),
  username: text().notNull(), secret: text().notNull(), salt: text().notNull(), phone: text(),
  department: text(), license: text()
}, t => [uniqueIndex('staff_name').on(t.owner, t.username)])
export const patients = sqliteTable('patients', {
  id: text().primaryKey(), owner: text().notNull(), name: text().notNull(), pin: text().notNull(),
  face: text(), created: integer().notNull(), plan: text().notNull(),
  hn: text(), intake: text()
}, t => [uniqueIndex('patient_pin').on(t.owner,t.pin),uniqueIndex('patient_hn').on(t.owner,t.hn)])
export const sessions = sqliteTable('sessions', {
  id: text().primaryKey(), owner: text().notNull(), subject: text().notNull(), role: text().notNull(), expires: integer().notNull()
}, t => [index('expires').on(t.expires)])
export const attempts = sqliteTable('attempts', {
  id: text().primaryKey(), count: integer().notNull(), until: integer().notNull()
})
export const workouts = sqliteTable('workouts',{
  id: text().primaryKey(), patient: text().notNull(), owner: text().notNull(), created: integer().notNull(),
  move: integer().notNull(), reps: integer().notNull(), goal: integer().notNull(), angle: real().notNull(),
  hold: real().notNull(), target: integer().notNull(), duration: integer().notNull(), mode: text().notNull()
}, t=>[index('past_sessions').on(t.owner,t.patient,t.created)])
export const alerts = sqliteTable('alerts', {
  id: text().primaryKey(), owner: text().notNull(), created: integer().notNull(), status: text().notNull(), device: text().notNull()
}, t=>[index('pending').on(t.owner,t.status,t.created)])
