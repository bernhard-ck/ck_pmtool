/*
  Warnings:

  - You are about to drop the column `email` on the `CrewMember` table. All the data in the column will be lost.
  - You are about to drop the column `phone` on the `CrewMember` table. All the data in the column will be lost.
  - You are about to drop the column `skills` on the `CrewMember` table. All the data in the column will be lost.
  - You are about to drop the `Document` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Link` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "CompanyType" AS ENUM ('CLIENT', 'SUPPLIER', 'BOTH');

-- DropForeignKey
ALTER TABLE "Document" DROP CONSTRAINT "Document_projectId_fkey";

-- DropForeignKey
ALTER TABLE "Link" DROP CONSTRAINT "Link_projectId_fkey";

-- DropIndex
DROP INDEX "CrewMember_email_key";

-- AlterTable
ALTER TABLE "CrewMember" DROP COLUMN "email",
DROP COLUMN "phone",
DROP COLUMN "skills",
ADD COLUMN     "archived" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "birthday" TIMESTAMP(3),
ADD COLUMN     "clothingSize" TEXT,
ADD COLUMN     "dietary" TEXT,
ADD COLUMN     "displayName" TEXT,
ADD COLUMN     "driversLicense" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "idNumber" TEXT,
ADD COLUMN     "licensePlate" TEXT,
ADD COLUMN     "middleName" TEXT,
ADD COLUMN     "note" TEXT,
ADD COLUMN     "passportNumber" TEXT,
ADD COLUMN     "pronouns" TEXT,
ALTER COLUMN "type" SET DEFAULT 'FREELANCER';

-- DropTable
DROP TABLE "Document";

-- DropTable
DROP TABLE "Link";

-- CreateTable
CREATE TABLE "SystemSetting" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Company" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "type" "CompanyType" NOT NULL DEFAULT 'BOTH',
    "addressStreet" TEXT,
    "addressCity" TEXT,
    "addressZip" TEXT,
    "addressCountry" TEXT DEFAULT 'Belgium',
    "phone" TEXT,
    "email" TEXT,
    "website" TEXT,
    "instagram" TEXT,
    "linkedin" TEXT,
    "taxId" TEXT,
    "taxIdRegion" TEXT DEFAULT 'EU',
    "notes" TEXT,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanyContact" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "companyId" INTEGER NOT NULL,

    CONSTRAINT "CompanyContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrewEmail" (
    "id" SERIAL NOT NULL,
    "label" TEXT NOT NULL DEFAULT 'Work',
    "email" TEXT NOT NULL,
    "crewMemberId" INTEGER NOT NULL,

    CONSTRAINT "CrewEmail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrewPhone" (
    "id" SERIAL NOT NULL,
    "label" TEXT NOT NULL DEFAULT 'Mobile',
    "number" TEXT NOT NULL,
    "crewMemberId" INTEGER NOT NULL,

    CONSTRAINT "CrewPhone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrewAddress" (
    "id" SERIAL NOT NULL,
    "label" TEXT NOT NULL DEFAULT 'Home',
    "street" TEXT,
    "city" TEXT,
    "postalCode" TEXT,
    "country" TEXT DEFAULT 'Belgium',
    "isHomebase" BOOLEAN NOT NULL DEFAULT false,
    "crewMemberId" INTEGER NOT NULL,

    CONSTRAINT "CrewAddress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrewSocial" (
    "id" SERIAL NOT NULL,
    "platform" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "url" TEXT,
    "crewMemberId" INTEGER NOT NULL,

    CONSTRAINT "CrewSocial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrewWebsite" (
    "id" SERIAL NOT NULL,
    "label" TEXT NOT NULL DEFAULT 'Portfolio',
    "url" TEXT NOT NULL,
    "crewMemberId" INTEGER NOT NULL,

    CONSTRAINT "CrewWebsite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Skill" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Skill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CrewDocument" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "crewMemberId" INTEGER NOT NULL,

    CONSTRAINT "CrewDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectLink" (
    "id" SERIAL NOT NULL,
    "title" TEXT,
    "url" TEXT NOT NULL,
    "sticky" BOOLEAN NOT NULL DEFAULT false,
    "projectId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectDebrief" (
    "id" SERIAL NOT NULL,
    "content" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "sentiment" TEXT NOT NULL,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "important" BOOLEAN NOT NULL DEFAULT false,
    "projectId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectDebrief_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectNeed" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "category" TEXT NOT NULL DEFAULT 'General',
    "subCategory" TEXT,
    "location" TEXT,
    "fromDate" TIMESTAMP(3),
    "untilDate" TIMESTAMP(3),
    "projectId" INTEGER NOT NULL,

    CONSTRAINT "ProjectNeed_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_CrewSkills" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_CrewSkills_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_CrewCompanies" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_CrewCompanies_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_CrewCategories" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_CrewCategories_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "SystemSetting_key_key" ON "SystemSetting"("key");

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Skill_name_key" ON "Skill"("name");

-- CreateIndex
CREATE INDEX "_CrewSkills_B_index" ON "_CrewSkills"("B");

-- CreateIndex
CREATE INDEX "_CrewCompanies_B_index" ON "_CrewCompanies"("B");

-- CreateIndex
CREATE INDEX "_CrewCategories_B_index" ON "_CrewCategories"("B");

-- AddForeignKey
ALTER TABLE "CompanyContact" ADD CONSTRAINT "CompanyContact_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrewEmail" ADD CONSTRAINT "CrewEmail_crewMemberId_fkey" FOREIGN KEY ("crewMemberId") REFERENCES "CrewMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrewPhone" ADD CONSTRAINT "CrewPhone_crewMemberId_fkey" FOREIGN KEY ("crewMemberId") REFERENCES "CrewMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrewAddress" ADD CONSTRAINT "CrewAddress_crewMemberId_fkey" FOREIGN KEY ("crewMemberId") REFERENCES "CrewMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrewSocial" ADD CONSTRAINT "CrewSocial_crewMemberId_fkey" FOREIGN KEY ("crewMemberId") REFERENCES "CrewMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrewWebsite" ADD CONSTRAINT "CrewWebsite_crewMemberId_fkey" FOREIGN KEY ("crewMemberId") REFERENCES "CrewMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CrewDocument" ADD CONSTRAINT "CrewDocument_crewMemberId_fkey" FOREIGN KEY ("crewMemberId") REFERENCES "CrewMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectLink" ADD CONSTRAINT "ProjectLink_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectDebrief" ADD CONSTRAINT "ProjectDebrief_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectNeed" ADD CONSTRAINT "ProjectNeed_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CrewSkills" ADD CONSTRAINT "_CrewSkills_A_fkey" FOREIGN KEY ("A") REFERENCES "CrewMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CrewSkills" ADD CONSTRAINT "_CrewSkills_B_fkey" FOREIGN KEY ("B") REFERENCES "Skill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CrewCompanies" ADD CONSTRAINT "_CrewCompanies_A_fkey" FOREIGN KEY ("A") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CrewCompanies" ADD CONSTRAINT "_CrewCompanies_B_fkey" FOREIGN KEY ("B") REFERENCES "CrewMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CrewCategories" ADD CONSTRAINT "_CrewCategories_A_fkey" FOREIGN KEY ("A") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CrewCategories" ADD CONSTRAINT "_CrewCategories_B_fkey" FOREIGN KEY ("B") REFERENCES "CrewMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
