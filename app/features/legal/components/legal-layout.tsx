import { SiteHeader } from "~/features/marketing/components/site-header";
import { SiteFooter } from "~/features/marketing/components/site-footer";
import { LEGAL_INFO } from "../legal-info";

/** 운영자 정보 값. 비어 있으면 눈에 띄게 "입력 필요" 로 표시 (공개 전에 채우도록) */
export function Fill({ value, label }: { value: string | null; label: string }) {
  if (value) return <>{value}</>;
  return (
    <mark className="rounded bg-amber-100 px-1 font-medium text-amber-900">[{label} 입력 필요]</mark>
  );
}

/** 조항 하나 */
export function Clause({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-3">
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
      <div className="space-y-3 leading-relaxed text-zinc-700 [&_li]:ml-5 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ul]:list-disc [&_ul]:space-y-1.5">
        {children}
      </div>
    </section>
  );
}

/** 이용약관·개인정보처리방침 공통 틀: 랜딩과 같은 상단 메뉴·푸터 + 목차 + 본문 */
export function LegalLayout({
  isLoggedIn,
  title,
  intro,
  toc,
  children,
}: {
  isLoggedIn: boolean;
  title: string;
  intro: React.ReactNode;
  toc: { id: string; title: string }[];
  children: React.ReactNode;
}) {
  return (
    <div className="relative overflow-x-clip">
      <SiteHeader isLoggedIn={isLoggedIn} />
      <main className="px-4 py-16">
        <article className="mx-auto max-w-3xl space-y-10">
          <header className="space-y-3 border-b pb-8">
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
            <p className="text-sm text-muted-foreground">
              시행일: <Fill value={LEGAL_INFO.effectiveDate} label="시행일" />
            </p>
            <div className="leading-relaxed text-zinc-700">{intro}</div>
          </header>

          <nav aria-label="목차" className="rounded-2xl bg-muted/60 p-5">
            <h2 className="mb-2 text-sm font-semibold">목차</h2>
            <ol className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              {toc.map((item) => (
                <li key={item.id}>
                  <a href={`#${item.id}`} className="text-muted-foreground hover:text-foreground hover:underline">
                    {item.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="space-y-10">{children}</div>
        </article>
      </main>
      <SiteFooter isLoggedIn={isLoggedIn} />
    </div>
  );
}
