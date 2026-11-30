import { useLoaderData } from "react-router";
import { getOptionalUser } from "~/server/auth.server";
import type { Route } from "./+types/landing";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import { Hero } from "../components/hero";
import { HowItWorks } from "../components/how-it-works";
import { Features } from "../components/features";
import { TemplateShowcase } from "../components/template-showcase";
import { Faq } from "../components/faq";
import { CtaBand } from "../components/cta-band";

const TITLE = "Sheetboard · 엑셀을 올리면 보고용 대시보드가 바로";
const DESCRIPTION =
  "엑셀 파일을 올리면 템플릿에 맞춰 KPI·차트·표가 담긴 대시보드를 만들어 주는 서비스. 제목 행·합계 행·날짜 형식까지 자동으로 정리합니다.";

export function meta({}: Route.MetaArgs) {
  return [
    { title: TITLE },
    { name: "description", content: DESCRIPTION },
    { property: "og:type", content: "website" },
    { property: "og:title", content: TITLE },
    { property: "og:description", content: DESCRIPTION },
    { property: "og:site_name", content: "Sheetboard" },
  ];
}

/** 로그인 여부만 확인 (버튼 문구·이동 경로가 달라짐). 로그인했어도 랜딩은 그대로 보여 줌 */
export async function loader({ request }: Route.LoaderArgs) {
  const { user } = await getOptionalUser(request);
  return { isLoggedIn: Boolean(user) };
}

export default function Landing() {
  const { isLoggedIn } = useLoaderData<typeof loader>();

  return (
    <div className="relative overflow-x-clip">
      <SiteHeader isLoggedIn={isLoggedIn} />
      <main>
        <Hero isLoggedIn={isLoggedIn} />
        <HowItWorks />
        <Features />
        <TemplateShowcase isLoggedIn={isLoggedIn} />
        <Faq />
        <CtaBand isLoggedIn={isLoggedIn} />
      </main>
      <SiteFooter isLoggedIn={isLoggedIn} />
    </div>
  );
}
