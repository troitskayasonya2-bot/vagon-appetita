// Concept campaign: all interactions stay local; no personal data is transmitted.
export function createCampaignSection({screen,onReplay,mount=screen}) {
 const content=document.createElement('div');content.className='campaign-continuation';
 content.innerHTML=`
 <section id="campaign-entry" class="campaign-entry" aria-labelledby="campaign-entry-title">
  <div class="campaign-entry-grid campaign-wrap">
  <div class="campaign-ticket">
   <div class="campaign-ticket-copy"><h2 id="campaign-entry-title" tabindex="-1">Теперь твоя<br>очередь ехать</h2><p>Разыгрываем поездку на двоих по России и сертификаты ВкусВилла.</p></div>
   <div class="campaign-ticket-form">
    <form id="campaign-form" novalidate>
     <label class="sr-only" for="campaign-email">Твоя почта</label>
     <input id="campaign-email" type="email" inputmode="email" autocomplete="email" placeholder="Твоя почта" maxlength="254" required aria-describedby="campaign-error">
     <div class="campaign-consent"><input id="campaign-consent" type="checkbox" required aria-labelledby="campaign-consent-label"><span id="campaign-consent-label"><label for="campaign-consent">Согласен </label><span class="campaign-consent-link"><label for="campaign-consent">с </label><button class="campaign-text-button" type="button" data-campaign-info="rules">правилами акции</button></span></span></div>
     <p id="campaign-error" class="campaign-error" aria-live="polite"></p>
     <button class="campaign-cta" type="submit">Участвовать в розыгрыше</button>
    </form>
    <div id="campaign-success" hidden role="status"><p class="campaign-eyebrow">Попутного аппетита!</p><h3 tabindex="-1">Ты в списке<br>пассажиров!</h3><p>Всё готово для следующего путешествия.</p><p class="campaign-demo-note">Это демонстрация подтверждения. Заявка не отправлена, розыгрыш не проводится.</p><button class="campaign-text-button campaign-again" type="button">Ещё один рейс</button></div>
   </div>
  </div>
  <figure class="campaign-passengers"><img src="./assets/result-passengers-extended.png" alt="Турист и бабушка устроились за столиком в поезде" width="1390" height="1132" decoding="async"><svg class="campaign-furniture-tail" viewBox="1382 0 2 1132" preserveAspectRatio="none" aria-hidden="true"><image href="./assets/result-passengers-extended.png" width="1390" height="1132"/></svg></figure>
  </div>
 </section>
 <footer class="campaign-footer campaign-wrap"><img src="./assets/live-logos.svg" alt="ВкусВилл × РЖД" width="240" height="60"><nav aria-label="Информация об акции"><button class="campaign-text-button" type="button" data-campaign-info="rules">Условия акции</button><button class="campaign-text-button" type="button" data-campaign-info="privacy">О данных</button><button class="campaign-text-button" type="button" data-campaign-top>К результату ↑</button></nav><p>Учебный концепт коллаборации. Не является действующей акцией ВкусВилла или РЖД. Призы и условия предложены для портфолио; сроки проведения не назначены.</p></footer>
 <dialog class="campaign-info" aria-labelledby="campaign-info-title"><button class="campaign-info-close" type="button" aria-label="Закрыть">×</button><h2 id="campaign-info-title"></h2><div class="campaign-info-copy"></div><button class="campaign-cta campaign-info-done" type="button">Понятно</button></dialog>
 `;
 mount.append(content);
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const scrollTo=target=>{target.scrollIntoView({behavior:reduced()?'instant':'smooth',block:'start'});target.querySelector('h2')?.focus({preventScroll:true});};
 const form=content.querySelector('form'),email=content.querySelector('#campaign-email'),consent=content.querySelector('#campaign-consent'),error=content.querySelector('#campaign-error'),success=content.querySelector('#campaign-success'),info=content.querySelector('dialog');
 content.querySelector('[data-campaign-top]').addEventListener('click',()=>{screen.scrollTo({top:0,behavior:reduced()?'instant':'smooth'});screen.querySelector('#result-title').focus({preventScroll:true});});
 const clearError=()=>{error.textContent='';email.removeAttribute('aria-invalid');consent.removeAttribute('aria-invalid');};
 email.addEventListener('input',clearError);consent.addEventListener('change',clearError);
 form.addEventListener('submit',e=>{
  e.preventDefault();clearError();email.value=email.value.trim();
  if(!email.value||!email.validity.valid){error.textContent='Проверь почту: например, name@example.ru';email.setAttribute('aria-invalid','true');email.focus();return;}
  if(!consent.checked){error.textContent='Сначала прочитай и прими условия участия.';consent.setAttribute('aria-invalid','true');consent.focus();return;}
  form.reset();form.hidden=true;success.hidden=false;success.querySelector('h3').focus({preventScroll:true});success.scrollIntoView({block:'center',behavior:reduced()?'instant':'smooth'});
 });
 content.querySelector('.campaign-again').addEventListener('click',onReplay);
 const descriptions={
  rules:['Условия концепции','<p>«Вагон аппетита» — учебный кейс, а не действующий розыгрыш.</p><p>Предложенная механика: пройти игру, оставить почту и принять условия. Любой результат подходит; баллы не увеличивают шансы. Одна почта — одно участие, победитель определяется случайно.</p><p>Идея призов: поездка на двоих по России, еда в дорогу и сертификаты ВкусВилла. Маршрут, стоимость, число сертификатов и сроки для этого концепта не назначены.</p><p>Демонстрационная форма не регистрирует участников и не отправляет данные.</p>'],
  privacy:['О данных','<p>Почта обрабатывается только в этой вкладке для демонстрации формы: проверяется её формат и показывается подтверждение.</p><p>Она не отправляется на сервер, не сохраняется в хранилище браузера и очищается после демонстрационной отправки или выхода с финального экрана.</p>']
 };
 content.querySelectorAll('[data-campaign-info]').forEach(button=>button.addEventListener('click',()=>{const [title,body]=descriptions[button.dataset.campaignInfo];info.querySelector('h2').textContent=title;info.querySelector('.campaign-info-copy').innerHTML=body;info.showModal();}));
 for(const button of info.querySelectorAll('button'))button.addEventListener('click',()=>info.close());
 info.addEventListener('click',e=>{if(e.target===info){const r=info.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)info.close();}});
 return {open:()=>scrollTo(content.querySelector('#campaign-entry')),reset:()=>{form.reset();clearError();form.hidden=false;success.hidden=true;if(info.open)info.close();}};
}
