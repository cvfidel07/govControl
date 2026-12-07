// El poco JS de la web: tema, filtros de promesas, expandir y contraer, gráficas de los indicadores
// y abrir la sección de un partido al llegar desde su medidor de la cabecera.

// --- Tema ---

for (const boton of document.querySelectorAll<HTMLButtonElement>('[data-cambiar-tema]')) {
  boton.addEventListener('click', () => {
    const nuevo = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = nuevo;
    try {
      localStorage.setItem('tema', nuevo);
    } catch {
      // Sin almacenamiento (modo privado estricto): el cambio dura hasta recargar.
    }
  });
}

// --- Filtros de promesas ---

const botonesFiltro = [...document.querySelectorAll<HTMLButtonElement>('[data-filtro]')];
const avisoVacio = document.querySelector<HTMLElement>('[data-sin-resultados]');

function filtrar(estado: string) {
  for (const b of botonesFiltro) b.setAttribute('aria-pressed', String(b.dataset.filtro === estado));

  let visibles = 0;
  for (const tematica of document.querySelectorAll<HTMLDetailsElement>('[data-tematica]')) {
    let enTematica = 0;
    for (const p of tematica.querySelectorAll<HTMLElement>('[data-estado]')) {
      const ver = estado === 'todas' || p.dataset.estado === estado;
      p.hidden = !ver;
      if (ver) enTematica++;
    }
    tematica.hidden = enTematica === 0;
    // Con un filtro activo se abren las temáticas que tienen algo que enseñar.
    if (estado !== 'todas' && enTematica > 0) tematica.open = true;
    visibles += enTematica;
  }
  if (estado !== 'todas') {
    for (const partido of document.querySelectorAll<HTMLDetailsElement>('details.partido')) partido.open = true;
  }
  if (avisoVacio) avisoVacio.hidden = visibles > 0;
}

for (const b of botonesFiltro) b.addEventListener('click', () => filtrar(b.dataset.filtro ?? 'todas'));

// --- Expandir y contraer ---

// Un solo botón por sección con dos estados: 'Expandir todo' abre todos sus desplegables y pasa a
// 'Contraer todo', que los cierra y vuelve al estado inicial.
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-desplegar-todo]')) {
  b.addEventListener('click', () => {
    const abrir = b.getAttribute('aria-expanded') !== 'true';
    for (const d of document.querySelectorAll<HTMLDetailsElement>(b.dataset.desplegarTodo ?? '')) d.open = abrir;
    b.setAttribute('aria-expanded', String(abrir));
    b.textContent = abrir ? 'Contraer todo' : 'Expandir todo';
  });
}

// --- Gráfica de evolución de un indicador ---

for (const b of document.querySelectorAll<HTMLButtonElement>('[data-ver-grafico]')) {
  const fila = document.getElementById(b.getAttribute('aria-controls') ?? '');
  b.addEventListener('click', () => {
    if (!fila) return;
    const abrir = fila.hidden;
    fila.hidden = !abrir;
    b.setAttribute('aria-expanded', String(abrir));
    // En el móvil, una gráfica de más de un año se desliza: se empieza por lo más reciente.
    const zona = fila.querySelector<HTMLElement>('[data-desplazable]');
    if (abrir && zona) {
      zona.scrollLeft = zona.scrollWidth;
      marcarAnteriores(zona);
    }
  });
}

/** Difumina el borde izquierdo de la gráfica si quedan datos anteriores fuera de la vista. */
function marcarAnteriores(zona: HTMLElement) {
  zona.toggleAttribute('data-hay-antes', zona.scrollLeft > 2);
}

for (const zona of document.querySelectorAll<HTMLElement>('[data-desplazable]')) {
  zona.addEventListener('scroll', () => marcarAnteriores(zona), { passive: true });
}

// Tocar o pasar por un punto muestra su dato bajo la gráfica.
for (const punto of document.querySelectorAll<HTMLElement>('[data-lectura]')) {
  const mostrar = () => {
    const lectura = punto.closest('figure')?.querySelector<HTMLElement>('[data-lectura-grafico]');
    if (lectura) lectura.textContent = punto.dataset.lectura ?? '';
  };
  punto.addEventListener('pointerenter', mostrar);
  punto.addEventListener('click', mostrar);
}

// --- Abrir la sección de un partido o un elemento enlazado (#promesas-pp, #pp-eco-003…) ---

function abrirDestino(hash: string) {
  if (!hash) return;
  const destino = document.getElementById(decodeURIComponent(hash.slice(1)));
  if (!destino) return;
  // Abre todos los <details> que lo contienen, y el propio si lo es.
  let el: HTMLElement | null = destino;
  while (el) {
    if (el instanceof HTMLDetailsElement) el.open = true;
    el = el.parentElement;
  }
  destino.scrollIntoView({ block: 'start' });
}

abrirDestino(location.hash);
addEventListener('hashchange', () => abrirDestino(location.hash));

for (const enlace of document.querySelectorAll<HTMLAnchorElement>('[data-abrir-partido]')) {
  enlace.addEventListener('click', (ev) => {
    const hash = `#promesas-${enlace.dataset.abrirPartido}`;
    if (location.pathname !== '/') return; // En otras páginas, el enlace lleva a la portada con el hash.
    ev.preventDefault();
    history.pushState(null, '', hash);
    abrirDestino(hash);
  });
}
