/*
  Warnings:

  - Added the required column `estimatedMinutes` to the `Order` table without a default value. This is not possible if the table is not empty.
  - Added the required column `restaurantId` to the `Order` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "estimatedMinutes" INTEGER NOT NULL,
ADD COLUMN     "restaurantId" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "Order_restaurantId_idx" ON "Order"("restaurantId");
