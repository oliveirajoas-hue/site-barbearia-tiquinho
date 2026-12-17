import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyD5nfXqtH41RZjWH9Zj0p8lH7q-FV7Bb_s",
  authDomain: "barbearia-f6b71.firebaseapp.com",
  databaseURL: "https://barbearia-f6b71-default-rtdb.firebaseio.com",
  projectId: "barbearia-f6b71",
  storageBucket: "barbearia-f6b71.firebasestorage.app",
  messagingSenderId: "1027078640270",
  appId: "1:1027078640270:web:78d614425594d2a2c6afdf",
  measurementId: "G-9H0V8EJTR9"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export const ADMIN_EMAIL = "barbeariatrabalho31@gmail.com";

export const SERVICOS = [
  { id: "corte-navalhado-barba", nome: "Corte navalhado + barba", preco: 50.0, duracao: "60 min" },
  { id: "corte-navalhado-barba-sobrancelha", nome: "Corte navalhado + barba + sobrancelha", preco: 50.0, duracao: "60 min" },
  { id: "corte-social-barba", nome: "Corte social + barba", preco: 45.0, duracao: "60 min" },
  { id: "corte-social-barba-sobrancelha", nome: "Corte social + barba + sobrancelha", preco: 45.0, duracao: "60 min" },
  { id: "corte-navalhado", nome: "Corte navalhado", preco: 35.0, duracao: "60 min" },
  { id: "corte-navalhado-sobrancelha", nome: "Corte navalhado + sobrancelha", preco: 35.0, duracao: "60 min" },
  { id: "pigmentacao", nome: "Pigmentação", preco: 30.0, duracao: "60 min" },
  { id: "corte-social", nome: "Corte social", preco: 30.0, duracao: "60 min" },
  { id: "corte-social-sobrancelha", nome: "Corte social + sobrancelha", preco: 30.0, duracao: "60 min" },
  { id: "pezinho-barba", nome: "Pezinho + barba", preco: 20.0, duracao: "60 min" },
  { id: "barba", nome: "Barba", preco: 15.0, duracao: "60 min" },
  { id: "pezinho", nome: "Pezinho", preco: 5.0, duracao: "60 min" },
  { id: "sobrancelhas", nome: "Sobrancelhas", preco: 5.0, duracao: "60 min" },
];