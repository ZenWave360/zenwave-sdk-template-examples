-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "subscription" (
    "id" BIGSERIAL NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "customer_email" VARCHAR(254) NOT NULL,
    "plan" INTEGER NOT NULL,
    "start_date" DATE NOT NULL,
    "resume_on" DATE,
    "status" INTEGER NOT NULL,

    CONSTRAINT "subscription_pkey" PRIMARY KEY ("id")
);
