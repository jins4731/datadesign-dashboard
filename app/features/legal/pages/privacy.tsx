import { useLoaderData } from "react-router";
import { getOptionalUser } from "~/server/auth.server";
import type { Route } from "./+types/privacy";
import { Clause, Fill, LegalLayout } from "../components/legal-layout";
import { LEGAL_INFO } from "../legal-info";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "개인정보처리방침 · Sheetboard" },
    { name: "description", content: "Sheetboard 개인정보처리방침" },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const { user } = await getOptionalUser(request);
  return { isLoggedIn: Boolean(user) };
}

/**
 * 개인정보처리방침.
 * 내용은 현재 서비스 동작(수집 항목·저장 시점·쿠키·위탁사·저장 위치)을 그대로 적은 것입니다.
 * 기능이 바뀌면(예: 결제, 분석 도구, 탈퇴 기능 추가) 이 문서도 함께 고쳐야 합니다.
 */
const TOC = [
  { id: "purpose", title: "1. 개인정보의 처리 목적" },
  { id: "items", title: "2. 처리하는 개인정보 항목" },
  { id: "retention", title: "3. 처리 및 보유 기간" },
  { id: "third-party", title: "4. 제3자 제공" },
  { id: "entrust", title: "5. 처리 위탁" },
  { id: "location", title: "6. 개인정보의 저장 위치" },
  { id: "destroy", title: "7. 파기 절차 및 방법" },
  { id: "rights", title: "8. 정보주체의 권리와 행사 방법" },
  { id: "security", title: "9. 안전성 확보 조치" },
  { id: "cookies", title: "10. 쿠키의 사용" },
  { id: "officer", title: "11. 개인정보 보호책임자" },
  { id: "remedy", title: "12. 권익침해 구제 방법" },
  { id: "changes", title: "13. 개인정보처리방침의 변경" },
];

export default function Privacy() {
  const { isLoggedIn } = useLoaderData<typeof loader>();
  const operator = <Fill value={LEGAL_INFO.operatorName} label="운영자명" />;
  const email = <Fill value={LEGAL_INFO.contactEmail} label="문의 이메일" />;

  return (
    <LegalLayout
      isLoggedIn={isLoggedIn}
      title="개인정보처리방침"
      toc={TOC}
      intro={
        <p>
          {operator}(이하 &lsquo;운영자&rsquo;)는 {LEGAL_INFO.serviceName}(이하 &lsquo;서비스&rsquo;)를 운영하면서 「개인정보 보호법」에 따라
          이용자의 개인정보를 보호하고 관련 고충을 원활하게 처리하기 위해 다음과 같이 개인정보처리방침을 공개합니다.
        </p>
      }
    >
      <Clause id="purpose" title="1. 개인정보의 처리 목적">
        <p>운영자는 다음 목적을 위해서만 개인정보를 처리하며, 목적이 바뀌는 경우 사전에 알리고 필요한 절차를 거칩니다.</p>
        <ul>
          <li>회원 가입, 로그인 및 계정 관리</li>
          <li>업로드한 데이터와 대시보드의 저장 및 다시 불러오기 등 서비스 제공</li>
          <li>문의 응대 및 서비스 관련 공지</li>
        </ul>
      </Clause>

      <Clause id="items" title="2. 처리하는 개인정보 항목">
        <ul>
          <li><strong>회원 가입 시(필수):</strong> 이메일 주소, 비밀번호 (비밀번호는 인증 서비스에서 암호화되어 저장되며 운영자는 원문을 알 수 없습니다)</li>
          <li>
            <strong>데이터를 저장할 때:</strong> 업로드 화면에서 &lsquo;내 데이터에 저장&rsquo;을 누른 시트의 컬럼 이름과 값, 시트 이름.
            엑셀 파일은 이용자의 브라우저에서 읽어 처리하며, 파일을 고르는 것만으로는 서버에 저장되지 않고 이용자가 저장을 누른 시트만 저장됩니다.
            샘플 데이터처럼 저장하지 않은 데이터를 쓴 대시보드를 저장하면, 그 데이터도 함께 저장됩니다.
            업로드한 데이터에 개인정보가 포함된 경우 해당 정보도 함께 저장됩니다.
          </li>
          <li><strong>대시보드를 저장할 때:</strong> 대시보드 이름과 설정, 사용하는 데이터의 식별자</li>
          <li><strong>서비스 이용 과정에서 자동으로 생성되는 정보:</strong> 로그인 상태 유지를 위한 인증 쿠키, 화면 설정 쿠키, 접속 IP·접속 일시 등 서버 접속 기록(호스팅 사업자의 시스템에 기록됩니다)</li>
        </ul>
        <p>서비스는 광고나 행태 분석을 위한 정보를 수집하지 않습니다.</p>
      </Clause>

      <Clause id="retention" title="3. 처리 및 보유 기간">
        <ul>
          <li>회원 정보: 회원 탈퇴 시까지. 탈퇴를 요청하면 지체 없이 파기합니다.</li>
          <li>저장한 데이터와 대시보드: 이용자가 직접 삭제하거나 회원 탈퇴 시까지. 데이터와 대시보드는 따로 보관되므로, 대시보드를 지워도 그 대시보드가 쓰던 데이터는 남으며 따로 지울 수 있습니다.</li>
          <li>서버 접속 기록: 호스팅·인증 서비스 제공자의 보관 정책에 따른 기간 동안 보관된 후 삭제됩니다.</li>
          <li>관계 법령에서 보존을 요구하는 경우에는 해당 법령에서 정한 기간 동안 보관합니다.</li>
        </ul>
      </Clause>

      <Clause id="third-party" title="4. 제3자 제공">
        <p>운영자는 이용자의 개인정보를 제3자에게 제공하지 않습니다. 다만 법령에 특별한 규정이 있거나 수사기관이 법령에 정해진 절차에 따라 요구하는 경우는 예외로 합니다.</p>
      </Clause>

      <Clause id="entrust" title="5. 처리 위탁">
        <p>운영자는 서비스 제공을 위해 다음과 같이 개인정보 처리 업무를 위탁하고 있습니다.</p>
        <div className="overflow-x-auto">
          <table className="w-full border text-sm">
            <thead className="bg-muted/60">
              <tr>
                <th className="border px-3 py-2 text-left">수탁자</th>
                <th className="border px-3 py-2 text-left">위탁 업무</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border px-3 py-2">Supabase Inc.</td>
                <td className="border px-3 py-2">회원 인증(가입·로그인), 데이터베이스 운영(저장한 데이터·대시보드 보관)</td>
              </tr>
              <tr>
                <td className="border px-3 py-2">Vercel Inc.</td>
                <td className="border px-3 py-2">웹 서비스 호스팅</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>위탁 계약 시 개인정보가 안전하게 관리되도록 필요한 사항을 규정하고, 수탁자가 개인정보를 안전하게 처리하는지 감독합니다.</p>
      </Clause>

      <Clause id="location" title="6. 개인정보의 저장 위치">
        <p>
          회원 정보와 저장한 데이터·대시보드가 보관되는 데이터베이스, 그리고 서비스 서버는 대한민국(서울) 리전에서 운영됩니다.
          수탁자는 미국에 본사를 둔 회사이며, 수탁자의 운영·유지보수 과정에서 처리가 이루어질 수 있습니다.
        </p>
      </Clause>

      <Clause id="destroy" title="7. 파기 절차 및 방법">
        <p>보유 기간이 지나거나 처리 목적이 달성된 개인정보는 지체 없이 파기합니다. 전자적 파일 형태의 정보는 복구할 수 없는 방법으로 삭제합니다.</p>
      </Clause>

      <Clause id="rights" title="8. 정보주체의 권리와 행사 방법">
        <p>이용자는 언제든지 자신의 개인정보에 대해 열람, 정정, 삭제, 처리정지를 요구할 수 있고, 회원 탈퇴를 요청할 수 있습니다.</p>
        <p>
          저장한 데이터는 앱 왼쪽 메뉴의 &lsquo;올린 데이터&rsquo;에서, 저장한 대시보드는 앱 홈의 목록이나 대시보드 화면의 저장 메뉴에서 직접 삭제할 수 있으며,
          삭제하면 데이터베이스에서 바로 지워져 복구할 수 없습니다.
          현재 서비스 화면에서는 회원 탈퇴 기능을 제공하지 않으므로, 탈퇴와 그 밖의 요청은
          {" "}{email}(으)로 보내 주시면 본인 확인 후 지체 없이 처리하고 결과를 알려 드립니다.
        </p>
      </Clause>

      <Clause id="security" title="9. 안전성 확보 조치">
        <ul>
          <li>서비스와 이용자 사이의 모든 통신은 암호화(HTTPS)됩니다.</li>
          <li>비밀번호는 인증 서비스에서 암호화되어 저장됩니다.</li>
          <li>저장한 데이터와 대시보드는 로그인한 본인 계정으로만 조회할 수 있도록 접근을 제한합니다.</li>
          <li>데이터베이스 접속 정보 등 운영에 필요한 비밀 값은 서비스 코드와 분리해 관리합니다.</li>
        </ul>
      </Clause>

      <Clause id="cookies" title="10. 쿠키의 사용">
        <p>서비스는 다음 목적으로만 쿠키를 사용합니다.</p>
        <ul>
          <li>로그인 상태 유지 (인증 쿠키)</li>
          <li>사이드바를 펼치거나 접은 상태 등 화면 설정 기억</li>
        </ul>
        <p>
          이용자는 브라우저 설정에서 쿠키 저장을 거부하거나 삭제할 수 있습니다.
          다만 인증 쿠키를 거부하면 로그인이 필요한 기능을 이용할 수 없습니다. 광고·분석 목적의 쿠키는 사용하지 않습니다.
        </p>
      </Clause>

      <Clause id="officer" title="11. 개인정보 보호책임자">
        <p>개인정보 처리에 관한 업무를 총괄하고, 관련 문의와 불만 처리, 피해 구제를 담당하는 책임자는 다음과 같습니다.</p>
        <ul>
          <li>성명(직책): <Fill value={LEGAL_INFO.privacyOfficerName} label="개인정보 보호책임자" /></li>
          <li>연락처: <Fill value={LEGAL_INFO.privacyOfficerContact} label="보호책임자 연락처" /></li>
        </ul>
      </Clause>

      <Clause id="remedy" title="12. 권익침해 구제 방법">
        <p>개인정보 침해에 대한 신고나 상담이 필요한 경우 아래 기관에 문의할 수 있습니다.</p>
        <ul>
          <li>개인정보분쟁조정위원회: (국번 없이) 1833-6972 (www.kopico.go.kr)</li>
          <li>개인정보침해신고센터: (국번 없이) 118 (privacy.kisa.or.kr)</li>
          <li>대검찰청: (국번 없이) 1301 (www.spo.go.kr)</li>
          <li>경찰청: (국번 없이) 182 (ecrm.police.go.kr)</li>
        </ul>
      </Clause>

      <Clause id="changes" title="13. 개인정보처리방침의 변경">
        <p>
          이 개인정보처리방침은 <Fill value={LEGAL_INFO.effectiveDate} label="시행일" />부터 적용됩니다.
          내용을 추가하거나 변경하는 경우 시행 7일 전부터 서비스 화면을 통해 알리며, 이용자 권리에 중요한 변경은 30일 전부터 알립니다.
        </p>
      </Clause>
    </LegalLayout>
  );
}
