-- CreateTable
CREATE TABLE "checkins" (
    "id" SERIAL NOT NULL,
    "shop_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "checkins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "checkins_created_at_idx" ON "checkins"("created_at");

-- CreateIndex
CREATE INDEX "checkins_shop_id_created_at_idx" ON "checkins"("shop_id", "created_at");
