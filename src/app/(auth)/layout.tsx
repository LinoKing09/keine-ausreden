import { getSettings } from "@/lib/settings";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  return (
    <main className="pt-safe mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 flex flex-col items-center gap-3 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/icon/192?v=${s.logoVersion}`} alt="" className="h-20 w-20 rounded-[22%] shadow-lg" />
        <div className="text-2xl font-bold tracking-tight">{s.appName}</div>
      </div>
      <div className="card p-5">{children}</div>
    </main>
  );
}
