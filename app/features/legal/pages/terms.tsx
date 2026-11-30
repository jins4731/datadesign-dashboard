import { Link, useLoaderData } from "react-router";
import { getOptionalUser } from "~/server/auth.server";
import type { Route } from "./+types/terms";
import { Clause, Fill, LegalLayout } from "../components/legal-layout";
import { LEGAL_INFO } from "../legal-info";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "이용약관 · Sheetboard" },
    { name: "description", content: "Sheetboard 서비스 이용약관" },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const { user } = await getOptionalUser(request);
  return { isLoggedIn: Boolean(user) };
}

/**
 * 이용약관. 현재 서비스(무료 제공, 화면 내 탈퇴 기능 없음)를 기준으로 작성했습니다.
 * 유료 요금제·결제를 도입하면 요금·환불 조항을 추가해야 합니다.
 */
const TOC = [
  { id: "purpose", title: "제1조 목적" },
  { id: "definitions", title: "제2조 용어의 정의" },
  { id: "effect", title: "제3조 약관의 게시와 변경" },
  { id: "signup", title: "제4조 회원 가입" },
  { id: "service", title: "제5조 서비스의 내용" },
  { id: "change", title: "제6조 서비스의 변경과 중단" },
  { id: "fee", title: "제7조 이용 요금" },
  { id: "duties", title: "제8조 회원의 의무" },
  { id: "content", title: "제9조 회원 콘텐츠" },
  { id: "withdraw", title: "제10조 회원 탈퇴" },
  { id: "restrict", title: "제11조 이용 제한" },
  { id: "liability", title: "제12조 책임의 제한" },
  { id: "dispute", title: "제13조 분쟁 해결" },
];

export default function Terms() {
  const { isLoggedIn } = useLoaderData<typeof loader>();
  const operator = <Fill value={LEGAL_INFO.operatorName} label="운영자명" />;
  const email = <Fill value={LEGAL_INFO.contactEmail} label="문의 이메일" />;

  return (
    <LegalLayout
      isLoggedIn={isLoggedIn}
      title="이용약관"
      toc={TOC}
      intro={<p>이 약관은 {LEGAL_INFO.serviceName} 서비스를 이용하는 데 필요한 사항을 정합니다. 서비스를 이용하기 전에 꼭 읽어 주세요.</p>}
    >
      <Clause id="purpose" title="제1조 목적">
        <p>
          이 약관은 {operator}(이하 &lsquo;운영자&rsquo;)가 제공하는 {LEGAL_INFO.serviceName}(이하 &lsquo;서비스&rsquo;)의 이용과 관련하여
          운영자와 회원 사이의 권리, 의무 및 책임 사항을 정하는 것을 목적으로 합니다.
        </p>
      </Clause>

      <Clause id="definitions" title="제2조 용어의 정의">
        <ol>
          <li>&lsquo;서비스&rsquo;란 엑셀 파일을 업로드해 대시보드를 만들고 저장할 수 있도록 운영자가 제공하는 웹 서비스를 말합니다.</li>
          <li>&lsquo;회원&rsquo;이란 이 약관에 동의하고 이메일로 가입하여 서비스를 이용하는 자를 말합니다.</li>
          <li>&lsquo;회원 콘텐츠&rsquo;란 회원이 서비스에 업로드한 데이터와 회원이 만들거나 저장한 대시보드를 말합니다.</li>
        </ol>
      </Clause>

      <Clause id="effect" title="제3조 약관의 게시와 변경">
        <ol>
          <li>운영자는 이 약관을 회원이 쉽게 볼 수 있도록 서비스 화면에 게시합니다.</li>
          <li>운영자는 관련 법령을 위반하지 않는 범위에서 약관을 변경할 수 있으며, 변경 시 적용일과 변경 사유를 적용일 7일 전부터 공지합니다. 회원에게 불리한 변경은 30일 전부터 공지합니다.</li>
          <li>회원이 변경된 약관에 동의하지 않는 경우 이용을 중단하고 탈퇴할 수 있습니다.</li>
        </ol>
      </Clause>

      <Clause id="signup" title="제4조 회원 가입">
        <ol>
          <li>이용자는 이메일 주소와 비밀번호를 입력하고 이 약관과 <Link to="/privacy" className="font-medium underline">개인정보처리방침</Link>에 동의함으로써 회원으로 가입합니다.</li>
          <li>만 14세 미만은 회원으로 가입할 수 없습니다.</li>
          <li>타인의 이메일 주소를 사용하거나 사실과 다른 정보로 가입한 경우 운영자는 회원 자격을 제한할 수 있습니다.</li>
        </ol>
      </Clause>

      <Clause id="service" title="제5조 서비스의 내용">
        <p>운영자는 다음 기능을 제공합니다.</p>
        <ul>
          <li>엑셀 파일 업로드와 데이터 정리(헤더·날짜·숫자 형식 인식 등)</li>
          <li>대시보드 템플릿과 템플릿별 샘플 엑셀 제공</li>
          <li>차트·KPI·표 등으로 구성된 대시보드 생성, 배치 변경, 이미지 저장</li>
          <li>대시보드 저장 및 다시 불러오기</li>
        </ul>
      </Clause>

      <Clause id="change" title="제6조 서비스의 변경과 중단">
        <ol>
          <li>운영자는 서비스 개선을 위해 기능을 추가·변경할 수 있습니다.</li>
          <li>운영자는 설비 점검·교체, 장애, 천재지변 등 부득이한 사유가 있는 경우 서비스를 일시 중단할 수 있으며, 가능한 경우 미리 공지합니다.</li>
          <li>운영자가 서비스를 종료하는 경우 30일 전부터 공지하며, 회원이 저장한 대시보드를 확인할 수 있는 기간을 둡니다.</li>
        </ol>
      </Clause>

      <Clause id="fee" title="제7조 이용 요금">
        <p>서비스는 현재 별도 이용 요금 없이 제공됩니다. 유료 서비스를 도입하는 경우 요금과 조건을 미리 공지하며, 회원이 동의하지 않으면 유료 서비스가 적용되지 않습니다.</p>
      </Clause>

      <Clause id="duties" title="제8조 회원의 의무">
        <p>회원은 다음 행위를 해서는 안 됩니다.</p>
        <ul>
          <li>타인의 계정을 사용하거나 자신의 계정을 타인에게 양도·대여하는 행위</li>
          <li>업로드할 권한이 없는 데이터를 업로드하는 행위</li>
          <li>서비스의 정상적인 운영을 방해하거나 시스템에 부당하게 접근하는 행위</li>
          <li>관련 법령을 위반하는 행위</li>
        </ul>
        <p>회원이 업로드하는 데이터에 타인의 개인정보가 포함된 경우, 회원은 관련 법령에 따라 해당 정보를 적법하게 처리할 책임이 있습니다.</p>
      </Clause>

      <Clause id="content" title="제9조 회원 콘텐츠">
        <ol>
          <li>회원 콘텐츠의 권리는 회원에게 있습니다.</li>
          <li>운영자는 회원 콘텐츠를 서비스 제공(저장, 화면 표시, 대시보드 생성) 목적으로만 처리하며, 회원의 동의 없이 다른 목적으로 사용하거나 공개하지 않습니다.</li>
          <li>엑셀 파일은 회원의 브라우저에서 처리되며, 회원이 대시보드를 저장한 경우에만 서버에 저장됩니다.</li>
        </ol>
      </Clause>

      <Clause id="withdraw" title="제10조 회원 탈퇴">
        <ol>
          <li>회원은 언제든지 탈퇴를 요청할 수 있습니다. 현재 서비스 화면에서는 탈퇴 기능을 제공하지 않으므로 {email}(으)로 요청하면 운영자는 지체 없이 처리합니다.</li>
          <li>탈퇴하면 회원 정보와 저장한 대시보드는 <Link to="/privacy" className="font-medium underline">개인정보처리방침</Link>에 따라 파기되며 복구할 수 없습니다.</li>
        </ol>
      </Clause>

      <Clause id="restrict" title="제11조 이용 제한">
        <p>회원이 제8조를 위반한 경우 운영자는 위반 정도에 따라 경고, 일시 이용 정지, 회원 자격 제한 등의 조치를 할 수 있으며, 조치 사유를 회원에게 알립니다.</p>
      </Clause>

      <Clause id="liability" title="제12조 책임의 제한">
        <ol>
          <li>서비스는 업로드된 데이터를 자동으로 해석·집계하여 보여 줍니다. 회원은 대시보드의 결과를 중요한 업무 판단에 사용하기 전에 원본 데이터와 대조하여 확인해야 합니다.</li>
          <li>운영자는 천재지변, 회원의 귀책 사유, 운영자의 고의 또는 중대한 과실이 없는 서비스 장애로 발생한 손해에 대해서는 책임을 지지 않습니다.</li>
          <li>운영자는 회원 콘텐츠의 정확성이나 적법성에 대해 책임을 지지 않습니다.</li>
        </ol>
      </Clause>

      <Clause id="dispute" title="제13조 분쟁 해결">
        <ol>
          <li>운영자와 회원은 서비스와 관련한 분쟁을 원만하게 해결하기 위해 성실히 협의합니다.</li>
          <li>협의로 해결되지 않는 분쟁은 대한민국 법을 따르며, 「민사소송법」에 따른 관할 법원에서 해결합니다.</li>
        </ol>
        <p className="text-sm text-muted-foreground">부칙: 이 약관은 <Fill value={LEGAL_INFO.effectiveDate} label="시행일" />부터 시행합니다.</p>
      </Clause>
    </LegalLayout>
  );
}
