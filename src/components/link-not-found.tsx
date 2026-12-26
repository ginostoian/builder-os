/** For links a company sends its clients: plain and light, with none of our own branding or navigation. */
export function LinkNotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted px-6">
      <div className="max-w-[420px] rounded-[14px] bg-card px-7 py-8 text-center shadow-ring">
        <h1 className="text-lg font-semibold">This link doesn&apos;t work any more</h1>
        <p className="mt-2 leading-normal text-ink-2">It may have been replaced with a new one. Ask the company that sent it to send you the latest link.</p>
      </div>
    </main>
  );
}
