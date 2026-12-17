// Calendário visual: escreve a data no #input-data, então o agendar.js continua igual.
(() => {
  const input = document.getElementById('input-data');
  const raiz = document.getElementById('calendario');
  if (!input || !raiz) return;

  const FOLGAS = [1, 2]; // segunda e terça
  const nativo = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const primeiroMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  let mes = new Date(primeiroMes);

  raiz.innerHTML = `
    <div class="cal-topo">
      <button type="button" class="cal-nav" data-passo="-1" aria-label="Mês anterior">‹</button>
      <strong class="cal-mes" aria-live="polite"></strong>
      <button type="button" class="cal-nav" data-passo="1" aria-label="Próximo mês">›</button>
    </div>
    <div class="cal-grade cal-semana">${['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(d => `<span>${d}</span>`).join('')}</div>
    <div class="cal-grade cal-dias"></div>
    <p class="cal-rodape"></p>`;

  const titulo = raiz.querySelector('.cal-mes');
  const dias = raiz.querySelector('.cal-dias');
  const rodape = raiz.querySelector('.cal-rodape');

  // Campo com ícone que abre e fecha o calendário
  const campo = document.createElement('button');
  campo.type = 'button';
  campo.className = 'cal-campo';
  campo.innerHTML = '<span></span><span aria-hidden="true">📅</span>';
  raiz.before(campo);

  function abrir(sim) {
    raiz.classList.toggle('hidden', !sim);
    campo.setAttribute('aria-expanded', sim);
  }
  campo.onclick = () => abrir(raiz.classList.contains('hidden'));
  // composedPath: os dias são redesenhados no clique
  document.addEventListener('click', e => {
    const caminho = e.composedPath();
    if (!caminho.includes(raiz) && !caminho.includes(campo)) abrir(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !raiz.classList.contains('hidden')) { abrir(false); campo.focus(); }
  });

  function desenhar() {
    const escolhida = nativo.get.call(input);
    campo.firstChild.textContent = escolhida
      ? new Date(escolhida + 'T00:00').toLocaleDateString('pt-BR')
      : 'Selecione a data';
    titulo.textContent = mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    raiz.querySelector('[data-passo="-1"]').disabled = mes <= primeiroMes;
    dias.innerHTML = '';
    for (let i = 0; i < mes.getDay(); i++) dias.appendChild(document.createElement('span'));
    const total = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
    for (let n = 1; n <= total; n++) {
      const data = new Date(mes.getFullYear(), mes.getMonth(), n);
      const valor = iso(data);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cal-dia';
      b.textContent = n;
      b.disabled = data < hoje || FOLGAS.includes(data.getDay()) ||
        (input.min && valor < input.min) || (input.max && valor > input.max);
      b.setAttribute('aria-label', data.toLocaleDateString('pt-BR', { dateStyle: 'full' }));
      b.setAttribute('aria-pressed', valor === escolhida);
      if (valor === iso(hoje)) b.classList.add('hoje');
      b.onclick = () => {
        input.value = valor;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        abrir(false);
        campo.focus();
      };
      dias.appendChild(b);
    }
    rodape.textContent = escolhida
      ? new Date(escolhida + 'T00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
      : 'Segunda e terça não abrimos.';
  }

  // Redesenha também quando o agendar.js muda a data ou os limites
  Object.defineProperty(input, 'value', {
    get() { return nativo.get.call(this); },
    set(v) { nativo.set.call(this, v); desenhar(); }
  });
  new MutationObserver(desenhar).observe(input, { attributes: true, attributeFilter: ['min', 'max'] });

  raiz.querySelectorAll('.cal-nav').forEach(b => b.onclick = () => {
    mes = new Date(mes.getFullYear(), mes.getMonth() + Number(b.dataset.passo), 1);
    desenhar();
  });
  desenhar();
  abrir(false);
})();