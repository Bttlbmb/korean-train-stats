// GitHub Pages serves /404.html for missing addresses in either language.
// Its address can be arbitrarily deep, so fallback navigation stays root-relative rather than inheriting that missing path.
if(location.pathname.startsWith('/ko/')){
 document.documentElement.lang='ko';
 document.title='페이지를 찾을 수 없습니다 · Korean Train Stats';
 const main=document.querySelector('main');
 main.innerHTML='<div class="empty"><h1>페이지를 찾을 수 없습니다.</h1><p class="muted">주소를 확인하거나 첫 화면에서 열차와 날짜별 기록을 찾아보세요. <a href="/ko/">첫 화면으로 이동</a></p></div>';
 const brand=document.querySelector('.brand');if(brand)brand.href='/ko/';
 const footer=document.querySelector('footer');
 if(footer)footer.innerHTML='<p>Korean Train Stats는 <a href="https://maxnurnus.com">Max Nurnus</a>가 운영하는 독립 프로젝트이며, 코레일이나 자료 제공자와 제휴하거나 승인을 받은 사이트가 아닙니다.</p><p>오류를 발견하셨거나 의견이 있으시면 <a href="mailto:hello@koreantrainstats.com">hello@koreantrainstats.com</a>으로 연락해 주세요.</p><p><a class="privacy-link" href="/ko/privacy/">개인정보 처리방침</a>에서 방문자 정보를 어떻게 다루는지 확인할 수 있습니다.</p>';
}
