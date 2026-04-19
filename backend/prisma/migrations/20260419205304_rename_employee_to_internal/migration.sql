/*
  Warnings:

  - The values [EMPLOYEE] on the enum `CrewType` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "CrewType_new" AS ENUM ('INTERNAL', 'FREELANCER', 'PARTNER_STAFF');
ALTER TABLE "public"."CrewMember" ALTER COLUMN "type" DROP DEFAULT;
ALTER TABLE "CrewMember" ALTER COLUMN "type" TYPE "CrewType_new" USING ("type"::text::"CrewType_new");
ALTER TYPE "CrewType" RENAME TO "CrewType_old";
ALTER TYPE "CrewType_new" RENAME TO "CrewType";
DROP TYPE "public"."CrewType_old";
ALTER TABLE "CrewMember" ALTER COLUMN "type" SET DEFAULT 'FREELANCER';
COMMIT;
