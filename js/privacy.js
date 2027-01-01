import {localeUtils} from './locale.js';

export const privacyUpdated='2026-12-21';
const heading=locale=>locale==='ko'?'개인정보 처리방침':'Privacy';
const github='<a href="https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection">GitHub Pages</a>';
const cloudflare='<a href="https://www.cloudflare.com/privacypolicy/">Cloudflare</a>';
const fastmail='<a href="https://www.fastmail.com/policies/privacy/">Fastmail</a>';
const email='<a href="mailto:hello@koreantrainstats.com">hello@koreantrainstats.com</a>';

export function pageInfo(locale='en'){
 const ko=locale==='ko',name=heading(locale),{date}=localeUtils(locale);
 return {
  title:`${name} · Korean Train Stats`,crumbs:[{name}],
  description:ko?'Korean Train Stats의 페이지 조회 수 집계 방식과 이용 중인 서비스, 개인정보 관련 문의 방법을 안내합니다.':'How Korean Train Stats counts page views, which services it uses, and how to get in touch about privacy.',
  footer:`<p>${ko?'최종 수정일':'Last updated'} <time datetime="${privacyUpdated}">${date(privacyUpdated,true)}</time></p>`
 };
}

export function renderPrivacy(locale='en'){
 const {backBtn}=localeUtils(locale);
 const notice=locale==='ko'?`
  <section>
   <h2>사이트 이용 통계</h2>
   <p>Korean Train Stats는 추적용 쿠키나 픽셀을 사용하지 않으며 방문자별 프로필을 만들지 않습니다.</p>
   <p>페이지별 조회 수를 일별로 집계합니다. 확인할 수 있는 경우 접속 국가와 방문자가 어떤 사이트를 통해 들어왔는지도 함께 집계합니다.</p>
   <p>이 통계에는 IP 주소, 방문자 식별자, 이전 페이지의 전체 주소를 저장하지 않습니다. 열차 번호나 역 이름 등의 검색 조건은 페이지 주소에 표시될 수 있지만 통계에는 저장하지 않습니다.</p>
  </section>
  <section>
   <h2>호스팅, 이메일 및 보안</h2>
   <p>이 사이트는 ${github}에서 호스팅하며 ${cloudflare}를 통해 제공합니다. 두 서비스 모두 보안을 위해 IP 주소를 저장할 수 있습니다. Cloudflare는 보안용 쿠키도 사용할 수 있습니다.</p>
   <p>이메일 문의는 ${fastmail}을 통해 주고받습니다.</p>
   <p>세 서비스 제공업체 모두 여러 국가에서 정보를 처리할 수 있습니다.</p>
  </section>
  <section>
   <h2>이용자의 권리</h2>
   <p>본인의 개인정보 사본을 요청하거나 개인정보의 정정 또는 삭제를 요청할 수 있습니다.</p>
  </section>
  <section>
   <h2>문의</h2>
   <p>Korean Train Stats는 <a href="https://maxnurnus.com">Max Nurnus</a>가 운영합니다. 개인정보 관련 문의나 요청은 ${email}으로 보내 주세요.</p>
  </section>`:`
  <section>
   <h2>Website statistics</h2>
   <p>Korean Train Stats does not use tracking cookies or tracking pixels, and it does not create visitor profiles.</p>
   <p>The site counts how often each page is viewed. Where available, the statistics also show which countries visitors come from and which websites referred them.</p>
   <p>The site stores daily totals without IP addresses, visitor identifiers, or full referring URLs. Search filters such as train numbers and station names can appear in the page URL, but the site does not store those filters in its statistics.</p>
  </section>
  <section>
   <h2>Hosting, email, and security</h2>
   <p>${github} hosts the site and ${cloudflare} serves its pages. Both services may store IP addresses for security purposes. Cloudflare may also use security cookies.</p>
   <p>${fastmail} handles email inquiries for Korean Train Stats.</p>
   <p>All three providers may process information in different countries.</p>
  </section>
  <section>
   <h2>Your rights</h2>
   <p>You can request a copy of your personal information or ask for it to be corrected or deleted.</p>
  </section>
  <section>
   <h2>Contact</h2>
   <p>Korean Train Stats is run by <a href="https://maxnurnus.com">Max Nurnus</a>. For privacy questions or requests, get in touch via ${email}.</p>
  </section>`;
 return `<article class="privacy"><div class="train-intro train-lead">${backBtn}<h1>${heading(locale)}</h1></div>${notice}</article>`;
}
