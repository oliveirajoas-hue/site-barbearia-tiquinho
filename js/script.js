document.addEventListener("DOMContentLoaded", () => {
    const topo = document.getElementById("topo");
    const menuToggle = document.querySelector(".menu-toggle");
    const navLinks = document.querySelector(".nav-links");

    // Abre e fecha o menu no celular
    const setMenu = (aberto) => {
        if (!menuToggle || !navLinks) return;

        navLinks.classList.toggle("active", aberto);
        menuToggle.setAttribute("aria-expanded", String(aberto));
        menuToggle.setAttribute("aria-label", aberto ? "Fechar menu" : "Abrir menu");

        const icone = menuToggle.querySelector("i");
        if (icone) {
            icone.className = aberto ? "fas fa-xmark" : "fas fa-bars";
        }
    };

    if (menuToggle && navLinks) {
        menuToggle.addEventListener("click", (e) => {
            e.stopPropagation();
            const estaAberto = navLinks.classList.contains("active");
            setMenu(!estaAberto);
        });

        // Fecha o menu ao clicar em um link
        navLinks.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", () => setMenu(false));
        });

        // Fecha o menu ao tocar fora do cabeçalho
        document.addEventListener("click", (e) => {
            if (topo && !topo.contains(e.target)) {
                setMenu(false);
            }
        });

        // Fecha o menu ao apertar Esc
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") setMenu(false);
        });
    }

    // Barra de navegação ganha fundo ao rolar a página
    if (topo) {
        const aoRolar = () => topo.classList.toggle("rolou", window.scrollY > 30);
        aoRolar();
        window.addEventListener("scroll", aoRolar, { passive: true });
    }

    // Se uma foto não existir na pasta imagens, usa o fallback da logo
    document.querySelectorAll(".galeria img, .sobre-foto img").forEach((img) => {
        img.addEventListener("error", () => {
            img.src = "imagens/WhatsApp Image 2026-11-05 at 21.35.58.jpeg";
        }, { once: true });
    });

    // Destaca o dia de hoje na tabela de horários
    const hoje = document.querySelector(`.horarios tr[data-dia="${new Date().getDay()}"]`);
    if (hoje) {
        hoje.classList.add("hoje");
        const celulaDia = hoje.querySelector("th");
        if (celulaDia && !celulaDia.querySelector(".tag-hoje")) {
            const tag = document.createElement("span");
            tag.className = "tag-hoje";
            tag.textContent = "hoje";
            celulaDia.appendChild(tag);
        }
    }

    // Busca e ordenação da lista de serviços
    const lista = document.getElementById("lista-servicos");
    const busca = document.getElementById("busca-servico");
    const ordem = document.getElementById("ordem-servico");
    const vazio = document.getElementById("servicos-vazio");

    if (lista && busca && ordem) {
        const itens = Array.from(lista.querySelectorAll(".preco-item"));
        const normalizar = (t) =>
            (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

        const atualizar = () => {
            const termo = normalizar(busca.value);
            const criterios = {
                padrao: (a, b) => Number(a.dataset.ordem) - Number(b.dataset.ordem),
                menor: (a, b) =>
                    Number(a.dataset.preco) - Number(b.dataset.preco) ||
                    Number(a.dataset.ordem) - Number(b.dataset.ordem),
                maior: (a, b) =>
                    Number(b.dataset.preco) - Number(a.dataset.preco) ||
                    Number(a.dataset.ordem) - Number(b.dataset.ordem),
                nome: (a, b) => (a.dataset.nome || "").localeCompare(b.dataset.nome || "", "pt-BR"),
            };

            const ordenarFn = criterios[ordem.value] || criterios.padrao;
            itens.sort(ordenarFn).forEach((item) => lista.appendChild(item));

            let visiveis = 0;
            itens.forEach((item) => {
                const mostrar = normalizar(item.dataset.nome).includes(termo);
                item.hidden = !mostrar;
                if (mostrar) visiveis++;
            });

            if (vazio) {
                vazio.hidden = visiveis > 0;
            }
        };

        busca.addEventListener("input", atualizar);
        ordem.addEventListener("change", atualizar);
    }

    // Comodidades: ao clicar em um item, mostra a informação dele
    const botoesComodidade = document.querySelectorAll(".comodidade");
    const infoComodidade = document.getElementById("comodidade-info");

    if (botoesComodidade.length && infoComodidade) {
        botoesComodidade.forEach((botao) => {
            botao.addEventListener("click", () => {
                const jaAberto = botao.getAttribute("aria-expanded") === "true";
                botoesComodidade.forEach((b) => b.setAttribute("aria-expanded", "false"));

                if (jaAberto) {
                    infoComodidade.hidden = true;
                    return;
                }

                botao.setAttribute("aria-expanded", "true");
                const titulo = document.createElement("strong");
                titulo.textContent = botao.getAttribute("aria-label") + ": ";
                infoComodidade.replaceChildren(titulo, botao.dataset.info || "");
                infoComodidade.hidden = false;
            });
        });
    }

    // Ano atual no rodapé
    const ano = document.getElementById("ano");
    if (ano) {
        ano.textContent = String(new Date().getFullYear());
    }
});