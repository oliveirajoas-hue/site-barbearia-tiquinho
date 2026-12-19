(() => {
    const CHAVE = "tiquinho_cookies_escolha";
    const COOKIE = "tiquinho_cookies";
    const OPCOES_VALIDAS = ["todos", "essenciais"];

    function iniciarCookies() {
        const banner = document.getElementById("cookie-box");
        const aceitar = document.getElementById("cookie-aceitar");
        const essenciais = document.getElementById("cookie-recusar");

        if (!banner || !aceitar || !essenciais) {
            console.error("Banner de cookies: elementos HTML não encontrados.");
            return;
        }

        function obterEscolha() {
            let escolha = null;

            try {
                escolha = localStorage.getItem(CHAVE);
            } catch (erro) {}

            if (!OPCOES_VALIDAS.includes(escolha)) {
                const cookie = document.cookie
                    .split("; ")
                    .find(item => item.startsWith(COOKIE + "="));

                escolha = cookie
                    ? decodeURIComponent(cookie.split("=").slice(1).join("="))
                    : null;
            }

            return OPCOES_VALIDAS.includes(escolha) ? escolha : null;
        }

        function abrirBanner() {
            banner.classList.add("is-open");
            banner.setAttribute("aria-hidden", "false");
        }

        function fecharBanner() {
            banner.classList.remove("is-open");
            banner.setAttribute("aria-hidden", "true");
        }

        function salvarEscolha(escolha) {
            if (!OPCOES_VALIDAS.includes(escolha)) return;

            try {
                localStorage.setItem(CHAVE, escolha);
            } catch (erro) {}

            const secure = location.protocol === "https:" ? "; Secure" : "";

            document.cookie =
                `${COOKIE}=${encodeURIComponent(escolha)}; Max-Age=15552000; Path=/; SameSite=Lax${secure}`;

            fecharBanner();

            window.dispatchEvent(
                new CustomEvent("tiquinho:cookies", {
                    detail: { escolha }
                })
            );
        }

        // Primeira visita: abre automaticamente.
        // Visita com preferência salva: mantém fechado.
        if (obterEscolha() === null) {
            abrirBanner();
        } else {
            fecharBanner();
        }

        // Aceitar todos os cookies.
        aceitar.addEventListener("click", () => {
            salvarEscolha("todos");
        });

        // Aceitar apenas os essenciais.
        essenciais.addEventListener("click", () => {
            salvarEscolha("essenciais");
        });

        // Disponibiliza os controles para o rodapé.
        window.TiquinhoCookies = {
            obter: obterEscolha,
            abrir: abrirBanner,
            limpar: () => {
                try {
                    localStorage.removeItem(CHAVE);
                } catch (erro) {}

                document.cookie =
                    `${COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;

                abrirBanner();
            }
        };
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", iniciarCookies, {
            once: true
        });
    } else {
        iniciarCookies();
    }
})();