import {
  auth,
  db,
  ADMIN_EMAIL,
  SERVICOS,
} from "./firebase-config.js";

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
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

// ---------- Horários por dia da semana ----------
function gerarHorarios(inicio, fim) {
  const lista = [];
  for (let h = inicio; h <= fim; h++) {
    lista.push(`${String(h).padStart(2, "0")}:00`);
  }
  return lista;
}

function horariosDoDia(dataISO) {
  if (!dataISO) return [];
  const [ano, mes, dia] = dataISO.split("-").map(Number);
  const diaSemana = new Date(ano, mes - 1, dia).getDay();

  if (diaSemana === 1 || diaSemana === 2) return []; // segunda e terça: folga
  if (diaSemana === 0) return gerarHorarios(7, 12); // domingo: 07:00 às 12:00
  if (diaSemana === 6) return [...gerarHorarios(7, 11), ...gerarHorarios(14, 22)]; // sábado: 07:00 às 11:00 e 14:00 às 22:00
  return [...gerarHorarios(8, 11), ...gerarHorarios(14, 21)]; // quarta a sexta: 08:00 às 11:00 e 14:00 às 21:00
}

// Elementos alinhados com o HTML
const adminLoginSection = document.getElementById("admin-login-section");
const adminDashboard = document.getElementById("admin-dashboard");
const btnLogout = document.getElementById("btn-logout");
const formAdminLogin = document.getElementById("form-admin-login");

const statHoje = document.getElementById("stat-hoje");
const statFaturamento = document.getElementById("stat-faturamento");
const statClientes = document.getElementById("stat-clientes");

const filtroData = document.getElementById("filtro-data");
const btnLimparFiltro = document.getElementById("btn-limpar-filtro");
const listaAgendamentosAdmin = document.getElementById("lista-agendamentos-admin");

const bloquearHorarioSelect = document.getElementById("bloquear-horario-select");
const bloquearMotivo = document.getElementById("bloquear-motivo");
const btnBloquearHorario = document.getElementById("btn-bloquear-horario");

let todosAgendamentos = [];
let unsubscribeAdmin = null;

function isEmailAdmin(email) {
  return String(email || "").toLowerCase() === String(ADMIN_EMAIL || "").toLowerCase();
}

// ---------- Login Administrativo ----------
formAdminLogin?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const senha = document.getElementById("admin-senha")?.value || "";

  if (!senha) {
    alert("Digite a chave de acesso.");
    return;
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, senha);
    if (!isEmailAdmin(cred.user.email)) {
      await signOut(auth);
      alert("Este usuário não tem permissão administrativa.");
    }
  } catch (err) {
    console.error("Erro no login admin:", err);
    alert(`Falha ao entrar (${err.code || "erro"}). Confira a senha de ${ADMIN_EMAIL}.`);
  }
});

btnLogout?.addEventListener("click", async () => {
  await signOut(auth);
});

// ---------- Bloqueio de Horários ----------
function atualizarOpcoesBloqueio() {
  if (!bloquearHorarioSelect) return;
  const dataReferencia = filtroData?.value || hojeLocal();
  const slots = horariosDoDia(dataReferencia);

  if (!slots.length) {
    bloquearHorarioSelect.innerHTML = `<option value="">Dia de folga (sem horários)</option>`;
    return;
  }

  bloquearHorarioSelect.innerHTML = slots
    .map((h) => `<option value="${h}">${h}</option>`)
    .join("");
}

btnBloquearHorario?.addEventListener("click", async () => {
  const data = filtroData?.value || hojeLocal();
  const horario = bloquearHorarioSelect?.value || "";
  const motivo = bloquearMotivo?.value.trim() || "Bloqueado pelo barbeiro";

  if (!horario) {
    alert("Escolha um dia de atendimento e um horário válido para bloquear.");
    return;
  }

  const jaOcupado = todosAgendamentos.some(
    (item) => item.data === data && item.horario === horario && item.status !== "cancelado"
  );

  if (jaOcupado) {
    alert("Já existe um agendamento ou bloqueio neste horário.");
    return;
  }

  try {
    await addDoc(collection(db, "agendamentos"), {
      clienteNome: motivo,
      clienteEmail: ADMIN_EMAIL,
      clienteTelefone: "",
      servicoId: "bloqueio",
      servicoNome: "Horário Bloqueado",
      preco: 0,
      valorExibicao: "Bloqueado",
      data,
      horario,
      status: "bloqueado",
      criadoEm: serverTimestamp(),
    });
    if (bloquearMotivo) bloquearMotivo.value = "";
    alert(`Horário ${horario} de ${formatarData(data)} bloqueado!`);
  } catch (err) {
    console.error("Erro ao bloquear horário:", err);
    alert("Não foi possível bloquear o horário.");
  }
});

// ---------- Renderização e Estatísticas ----------
function calcularPrecoItem(item) {
  if (typeof item.preco === "number") return item.preco;
  const texto = `${item.servicoId || ""} ${item.servicoNome || ""}`.toLowerCase();
  if (texto.includes("navalhado")) return 35;
  if (texto.includes("social")) return 30;
  const encontrado = SERVICOS.find((s) => s.id === item.servicoId);
  return encontrado ? Number(encontrado.preco) : 0;
}

function renderizarPainel() {
  const hoje = hojeLocal();
  const dataFiltro = filtroData?.value || "";

  const validos = todosAgendamentos.filter((i) => i.status !== "bloqueado");
  const qtdHoje = validos.filter(
    (i) => i.data === hoje && i.status !== "cancelado"
  ).length;

  const faturamento = validos
    .filter((i) => i.status === "concluido" || i.status === "confirmado")
    .reduce((soma, item) => soma + calcularPrecoItem(item), 0);

  const clientesUnicos = new Set(
    validos
      .filter((i) => i.status !== "cancelado")
      .map((i) => i.clienteUid || i.clienteEmail || i.clienteNome)
      .filter(Boolean)
  );

  if (statHoje) statHoje.textContent = String(qtdHoje);
  if (statFaturamento) statFaturamento.textContent = formatarMoeda(faturamento);
  if (statClientes) statClientes.textContent = String(clientesUnicos.size);

  const filtrados = todosAgendamentos
    .filter((item) => (!dataFiltro ? true : item.data === dataFiltro))
    .sort((a, b) =>
      `${a.data || ""} ${a.horario || ""}`.localeCompare(`${b.data || ""} ${b.horario || ""}`)
    );

  if (!listaAgendamentosAdmin) return;

  if (!filtrados.length) {
    listaAgendamentosAdmin.innerHTML = `<p class="text-muted">Nenhum agendamento encontrado.</p>`;
    return;
  }

  listaAgendamentosAdmin.innerHTML = filtrados
    .map((item) => {
      const preco = calcularPrecoItem(item);
      const precoTexto =
        item.status === "bloqueado" ? "Bloqueado" : formatarMoeda(preco);

      return `
        <div class="booking-item">
          <div>
            <strong style="color: var(--gold);">${esc(formatarData(item.data || ""))} às ${esc(item.horario || "")}</strong> — <span>${esc(item.clienteNome || "Cliente")}</span><br />
            <span>${esc(item.servicoNome || "Serviço")} (${esc(precoTexto)})</span>
            ${item.clienteTelefone ? `<br /><small class="text-muted">Tel: ${esc(item.clienteTelefone)}</small>` : ""}
          </div>
          <div style="display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap;">
            <span class="badge badge-${esc(item.status || "confirmado")}">${esc(item.status || "confirmado")}</span>
            ${
              item.status === "confirmado"
                ? `<button class="btn btn-gold" data-acao="concluir" data-id="${esc(item.id)}">Concluir</button>
                   <button class="btn btn-danger" data-acao="cancelar" data-id="${esc(item.id)}">Cancelar</button>`
                : ""
            }
            <button class="btn btn-outline" data-acao="excluir" data-id="${esc(item.id)}">Excluir</button>
          </div>
        </div>
      `;
    })
    .join("");

  listaAgendamentosAdmin.querySelectorAll("[data-acao]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const { acao, id } = btn.dataset;
      try {
        if (acao === "concluir") {
          await updateDoc(doc(db, "agendamentos", id), { status: "concluido" });
        } else if (acao === "cancelar") {
          await updateDoc(doc(db, "agendamentos", id), { status: "cancelado" });
        } else if (acao === "excluir") {
          if (!confirm("Remover este registro permanentemente?")) return;
          await deleteDoc(doc(db, "agendamentos", id));
        }
      } catch (err) {
        console.error("Erro ao atualizar agendamento:", err);
        alert("Erro ao executar ação no Firestore.");
      }
    });
  });
}

filtroData?.addEventListener("change", () => {
  atualizarOpcoesBloqueio();
  renderizarPainel();
});

btnLimparFiltro?.addEventListener("click", () => {
  if (filtroData) filtroData.value = "";
  atualizarOpcoesBloqueio();
  renderizarPainel();
});

// ---------- Sessão do Administrador ----------
onAuthStateChanged(auth, async (user) => {
  if (user && isEmailAdmin(user.email)) {
    adminLoginSection?.classList.add("hidden");
    adminDashboard?.classList.remove("hidden");
    btnLogout?.classList.remove("hidden");

    atualizarOpcoesBloqueio();

    if (unsubscribeAdmin) unsubscribeAdmin();
    unsubscribeAdmin = onSnapshot(
      collection(db, "agendamentos"),
      (snapshot) => {
        todosAgendamentos = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        renderizarPainel();
      },
      (err) => {
        console.error("Erro ao escutar agendamentos no admin:", err);
        if (listaAgendamentosAdmin) {
          listaAgendamentosAdmin.innerHTML = `<p class="text-muted">Erro ao carregar agendamentos do Firestore (${err.code || "permissão"}).</p>`;
        }
      }
    );
  } else {
    if (user && !isEmailAdmin(user.email)) {
      await signOut(auth);
    }
    if (unsubscribeAdmin) {
      unsubscribeAdmin();
      unsubscribeAdmin = null;
    }
    adminLoginSection?.classList.remove("hidden");
    adminDashboard?.classList.add("hidden");
    btnLogout?.classList.add("hidden");
  }
});