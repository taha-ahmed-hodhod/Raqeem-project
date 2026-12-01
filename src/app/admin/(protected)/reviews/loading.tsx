export default function AdminReviewsLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="جارٍ تحميل آراء العملاء"
      className="flex flex-col gap-6"
    >
      {/* Header Skeleton */}
      <div className="flex flex-col gap-2">
        <div className="h-9 w-80 max-w-full animate-pulse rounded-xl bg-[#EAE0F6]" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded-lg bg-[#F1EAF9]" />
      </div>

      {/* 3-Column Review Cards Skeleton */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div
            key={n}
            className="flex flex-col gap-4 rounded-[20px] border border-[#E3D6F5] bg-white p-5 shadow-2xs"
          >
            {/* Status Badge + Rating */}
            <div className="flex items-center justify-between">
              <div className="h-7 w-28 animate-pulse rounded-full bg-[#EFE7FA]" />
              <div className="h-6 w-14 animate-pulse rounded-full bg-[#FFF6D6]" />
            </div>

            {/* Name + Age Pills */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="h-9 animate-pulse rounded-xl bg-[#F3EDFC]" />
              <div className="h-9 animate-pulse rounded-xl bg-[#F3EDFC]" />
            </div>

            {/* Quote Block */}
            <div className="h-28 w-full animate-pulse rounded-2xl bg-[#F7F3FD]" />

            {/* Action Buttons */}
            <div className="mt-auto flex items-center justify-between gap-2 pt-1">
              <div className="flex gap-2">
                <div className="h-9 w-20 animate-pulse rounded-xl bg-[#F3EDFC]" />
                <div className="h-9 w-20 animate-pulse rounded-xl bg-[#EFE7FA]" />
              </div>
              <div className="h-9 w-24 animate-pulse rounded-xl bg-[#FDE8EF]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
