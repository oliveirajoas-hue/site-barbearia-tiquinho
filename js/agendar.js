import {
  auth,
  db,
  SERVICOS,
} from "./firebase-config.js";

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Funções auxiliares
function hojeLocal() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function formatarData(dataISO) {
  if (!dataISO) return "";
  const partes = String(dataISO).split("-");
  if (partes.length !== 3) return dataISO;
  return `${partes[2]}/${String(partes[1]).padStart(2, "0")}/${partes[0]}`;
}

function esc(valor) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

// Elementos de autenticação
const authSection = document.getElementById("auth-section");
const bookingSection = document.getElementById("booking-section");
const btnLogout = document.getElementById("btn-logout");

const tabLogin = document.getElementById("tab-login");
const tabCadastro = document.getElementById("tab-cadastro");
const formLogin = document.getElementById("form-login");
const formCadastro = document.getElementById("form-cadastro");

// Elementos de agendamento
const userNameDisplay = document.getElementById("user-name-display");
const selectServico = document.getElementById("select-servico");
const inputData = document.getElementById("input-data");
const avisoData = document.getElementById("aviso-data");
const horariosGrid = document.getElementById("horarios-grid");
const btnConfirmar = document.getElementById("btn-confirmar-agendamento");
const listaMeusAgendamentos = document.getElementById("lista-meus-agendamentos");

let usuarioAtual = null;
let perfilCliente = { nome: "Cliente", telefone: "" };
let horarioSelecionado = null;
let unsubscribeMeusAgendamentos = null;

function obterPrecoServico(item) {
  if (typeof item?.preco === "number") return Number(item.preco);
  const encontrado = SERVICOS.find(
    (s) => s.id === item?.servicoId || s.nome.toLowerCase() === String(item?.servicoNome || "").toLowerCase()
  );
  return encontrado ? Number(encontrado.preco) : 0;
}

// ---------- Abas Entrar / Criar Conta ----------
function alternarAba(modo) {
  const isLogin = modo === "login";

  if (formLogin) {
    formLogin.classList.toggle("hidden", !isLogin);
    formLogin.hidden = !isLogin;
  }
  if (formCadastro) {
    formCadastro.classList.toggle("hidden", isLogin);
    formCadastro.hidden = isLogin;
  }

  tabLogin?.classList.toggle("btn-gold", isLogin);
  tabLogin?.classList.toggle("btn-outline", !isLogin);
  tabLogin?.setAttribute("aria-selected", String(isLogin));

  tabCadastro?.classList.toggle("btn-gold", !isLogin);
  tabCadastro?.classList.toggle("btn-outline", isLogin);
  tabCadastro?.setAttribute("aria-selected", String(!isLogin));
}

tabLogin?.addEventListener("click", () => alternarAba("login"));
tabCadastro?.addEventListener("click", () => alternarAba("cadastro"));

// Garante que apenas a aba Entrar apareça inicialmente
alternarAba("login");

// ---------- Login ----------
formLogin?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("login-email")?.value.trim() || "";
  const senha = document.getElementById("login-senha")?.value || "";

  try {
    await signInWithEmailAndPassword(auth, email, senha);
  } catch (err) {
    console.error("Erro no login:", err);
    alert(`Falha no login (${err.code || "erro"}). Verifique o e-mail e a senha.`);
  }
});

// ---------- Cadastro ----------
formCadastro?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const nome = document.getElementById("cad-nome")?.value.trim() || "";
  const telefone = document.getElementById("cad-telefone")?.value.trim() || "";
  const email = document.getElementById("cad-email")?.value.trim() || "";
  const senha = document.getElementById("cad-senha")?.value || "";
  const aceite = document.getElementById("cad-aceite");

  if (!nome || !telefone || !email || senha.length < 6) {
    alert("Preencha todos os campos corretamente (senha com pelo menos 6 caracteres).");
    return;
  }

  if (aceite && !aceite.checked) {
    alert("Para criar a conta, é preciso aceitar a Política de Privacidade.");
    return;
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, senha);
    await updateProfile(cred.user, { displayName: nome });

    await setDoc(doc(db, "usuarios", cred.user.uid), {
      nome,
      telefone,
      email,
      aceitouPoliticaEm: serverTimestamp(),
      versaoPolitica: 1,
      criadoEm: serverTimestamp(),
    });
  } catch (err) {
    console.error("Erro no cadastro:", err);
    alert(`Erro ao criar conta (${err.code || "erro"}): ${err.message || "tente novamente."}`);
  }
});

// ---------- Logout ----------
btnLogout?.addEventListener("click", async () => {
  await signOut(auth);
});

// ---------- Serviços e Data ----------
function popularServicos() {
  if (!selectServico) return;

  selectServico.innerHTML =
    `<option value="">Selecione um serviço...</option>` +
    SERVICOS.map((s) => {
      const precoFormatado = formatarMoeda(s.preco);
      return `<option value="${esc(s.id)}">${esc(s.nome)} — ${esc(precoFormatado)} (${esc(s.duracao || "60 min")})</option>`;
    }).join("");

  const params = new URLSearchParams(window.location.search);
  const servicoParam = params.get("servico");
  if (servicoParam) {
    const normalizado = servicoParam.toLowerCase();
    const match = Array.from(selectServico.options).find((opt) =>
      opt.textContent.toLowerCase().includes(normalizado)
    );
    if (match) selectServico.value = match.value;
  }
}

function configurarDataMinima() {
  if (!inputData) return;
  const hoje = hojeLocal();
  inputData.min = hoje;
  if (!inputData.value) {
    inputData.value = hoje;
  }
}

// ---------- Horários por dia da semana ----------
function gerarHorarios(inicio, fim) {
  const lista = [];
  for (let h = inicio; h <= fim; h++) {
    lista.push(`${String(h).padStart(2, "0")}:00`);
  }
  return lista;
}

function horariosDoDia(dataISO) {
  const [ano, mes, dia] = dataISO.split("-").map(Number);
  const diaSemana = new Date(ano, mes - 1, dia).getDay(); // 0 = domingo, 6 = sábado

  if (diaSemana === 1 || diaSemana === 2) return [];                                  // segunda e terça: folga
  if (diaSemana === 0) return gerarHorarios(7, 12);                                   // domingo: 07:00 às 12:00
  if (diaSemana === 6) return [...gerarHorarios(7, 11), ...gerarHorarios(14, 22)];    // sábado: 07:00 às 11:00 e 14:00 às 22:00
  return [...gerarHorarios(8, 11), ...gerarHorarios(14, 21)];                         // quarta a sexta: 08:00 às 11:00 e 14:00 às 21:00
}

// ---------- Carregar Horários no Firestore ----------
async function carregarHorarios() {
  horarioSelecionado = null;
  if (btnConfirmar) btnConfirmar.disabled = true;
  if (horariosGrid) horariosGrid.innerHTML = "";

  const servicoId = selectServico?.value || "";
  const data = inputData?.value || "";

  if (!servicoId || !data) {
    if (avisoData) {
      avisoData.textContent = "Selecione um serviço e uma data para ver os horários.";
    }
    return;
  }

  if (avisoData) {
    avisoData.textContent = "Verificando horários disponíveis...";
  }

  try {
    const q = query(collection(db, "agendamentos"), where("data", "==", data));
    const snapshot = await getDocs(q);

    const horariosIndisponiveis = new Set();
    snapshot.forEach((docSnap) => {
      const item = docSnap.data();
      if (item.status !== "cancelado" && item.horario) {
        horariosIndisponiveis.add(item.horario);
      }
    });

    const horariosDoDiaAtual = horariosDoDia(data);

    if (!horariosDoDiaAtual.length) {
      if (avisoData) {
        avisoData.textContent = `Não há atendimento em ${formatarData(data)} (dia de folga). Escolha outra data.`;
      }
      return;
    }

    if (avisoData) {
      avisoData.textContent = `Horários para ${formatarData(data)}:`;
    }

    horariosDoDiaAtual.forEach((hora) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "slot-btn";
      btn.textContent = hora;

      if (horariosIndisponiveis.has(hora)) {
        btn.disabled = true;
        btn.title = "Horário indisponível";
      } else {
        btn.addEventListener("click", () => {
          horarioSelecionado = hora;
          if (btnConfirmar) btnConfirmar.disabled = false;
          horariosGrid
            ?.querySelectorAll(".slot-btn")
            .forEach((b) => b.classList.remove("selected"));
          btn.classList.add("selected");
        });
      }

      horariosGrid?.appendChild(btn);
    });
  } catch (err) {
    console.error("Erro ao carregar horários:", err);
    if (avisoData) {
      avisoData.textContent = "Erro ao consultar horários no Firestore.";
    }
  }
}

// ---------- Confirmar Agendamento ----------
btnConfirmar?.addEventListener("click", async () => {
  if (!usuarioAtual || !selectServico?.value || !inputData?.value || !horarioSelecionado) {
    return;
  }

  const servicoObj = SERVICOS.find((s) => s.id === selectServico.value);
  if (!servicoObj) return;

  const precoNumerico = Number(servicoObj.preco || 0);
  const valorExibicao = formatarMoeda(precoNumerico);
  const duracaoTexto = servicoObj.duracao || "60 min";

  btnConfirmar.disabled = true;
  btnConfirmar.textContent = "Confirmando...";

  try {
    const q = query(
      collection(db, "agendamentos"),
      where("data", "==", inputData.value),
      where("horario", "==", horarioSelecionado)
    );
    const snapConflito = await getDocs(q);
    const jaOcupado = snapConflito.docs.some((d) => d.data().status !== "cancelado");

    if (jaOcupado) {
      alert("Este horário acabou de ser reservado. Escolha outro horário.");
      await carregarHorarios();
      return;
    }

    await addDoc(collection(db, "agendamentos"), {
      clienteUid: usuarioAtual.uid,
      clienteEmail: usuarioAtual.email || "",
      clienteNome: perfilCliente.nome || usuarioAtual.displayName || "Cliente",
      clienteTelefone: perfilCliente.telefone || "",
      servicoId: servicoObj.id,
      servicoNome: servicoObj.nome,
      preco: precoNumerico,
      valorExibicao,
      duracao: duracaoTexto,
      data: inputData.value,
      horario: horarioSelecionado,
      status: "confirmado",
      criadoEm: serverTimestamp(),
    });

    alert(`Agendamento confirmado para ${formatarData(inputData.value)} às ${horarioSelecionado}!`);
    await carregarHorarios();
  } catch (err) {
    console.error("Erro ao criar agendamento:", err);
    alert("Erro ao salvar agendamento. Tente novamente.");
  } finally {
    btnConfirmar.textContent = "Confirmar Agendamento";
    btnConfirmar.disabled = !horarioSelecionado;
  }
});

// ---------- Meus Agendamentos em Tempo Real ----------
function escutarMeusAgendamentos(uid) {
  if (unsubscribeMeusAgendamentos) {
    unsubscribeMeusAgendamentos();
    unsubscribeMeusAgendamentos = null;
  }

  const q = query(collection(db, "agendamentos"), where("clienteUid", "==", uid));

  unsubscribeMeusAgendamentos = onSnapshot(
    q,
    (snapshot) => {
      const itens = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      itens.sort((a, b) =>
        `${a.data || ""} ${a.horario || ""}`.localeCompare(`${b.data || ""} ${b.horario || ""}`)
      );

      if (!listaMeusAgendamentos) return;

      if (!itens.length) {
        listaMeusAgendamentos.innerHTML = `<p class="text-muted">Você ainda não tem agendamentos.</p>`;
        return;
      }

      listaMeusAgendamentos.innerHTML = itens
        .map((item) => {
          const podeCancelar = item.status === "confirmado";
          const precoTexto = item.valorExibicao || formatarMoeda(obterPrecoServico(item));
          return `
            <div class="booking-item">
              <div>
                <strong style="color: var(--gold);">${esc(formatarData(item.data || ""))} às ${esc(item.horario || "")}</strong><br />
                <span>${esc(item.servicoNome || item.servicoId || "Serviço")} — ${esc(precoTexto)}</span>
              </div>
              <div style="display: flex; align-items: center; gap: 0.5rem;">
                <span class="badge badge-${esc(item.status || "confirmado")}">${esc(item.status || "confirmado")}</span>
                ${
                  podeCancelar
                    ? `<button class="btn btn-danger" data-cancelar-id="${esc(item.id)}">Cancelar</button>`
                    : ""
                }
              </div>
            </div>
          `;
        })
        .join("");

      listaMeusAgendamentos.querySelectorAll("[data-cancelar-id]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (!confirm("Deseja cancelar este agendamento?")) return;
          try {
            await updateDoc(doc(db, "agendamentos", btn.dataset.cancelarId), {
              status: "cancelado",
              canceladoEm: serverTimestamp(),
            });
            await carregarHorarios();
          } catch (err) {
            console.error("Erro ao cancelar:", err);
            alert("Não foi possível cancelar o agendamento.");
          }
        });
      });
    },
    (err) => {
      console.error("Erro ao ouvir agendamentos:", err);
      if (listaMeusAgendamentos) {
        listaMeusAgendamentos.innerHTML = `<p class="text-muted">Erro ao carregar seus agendamentos.</p>`;
      }
    }
  );
}

// ---------- Observador de Sessão ----------
onAuthStateChanged(auth, async (user) => {
  usuarioAtual = user;

  if (user) {
    authSection?.classList.add("hidden");
    bookingSection?.classList.remove("hidden");
    btnLogout?.classList.remove("hidden");

    perfilCliente = {
      nome: user.displayName || user.email?.split("@")[0] || "Cliente",
      telefone: "",
    };

    try {
      const snapPerfil = await getDoc(doc(db, "usuarios", user.uid));
      if (snapPerfil.exists()) {
        const dados = snapPerfil.data();
        perfilCliente.nome = dados.nome || perfilCliente.nome;
        perfilCliente.telefone = dados.telefone || "";
      }
    } catch (err) {
      console.warn("Perfil adicional não encontrado em usuarios:", err);
    }

    if (userNameDisplay) userNameDisplay.textContent = perfilCliente.nome;
    popularServicos();
    configurarDataMinima();
    escutarMeusAgendamentos(user.uid);
    await carregarHorarios();
  } else {
    if (unsubscribeMeusAgendamentos) {
      unsubscribeMeusAgendamentos();
      unsubscribeMeusAgendamentos = null;
    }
    alternarAba("login");
    authSection?.classList.remove("hidden");
    bookingSection?.classList.add("hidden");
    btnLogout?.classList.add("hidden");
    if (listaMeusAgendamentos) {
      listaMeusAgendamentos.innerHTML = `<p class="text-muted">Faça login para ver seus agendamentos.</p>`;
    }
  }
});

selectServico?.addEventListener("change", carregarHorarios);
inputData?.addEventListener("change", carregarHorarios);
