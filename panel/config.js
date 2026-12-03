// Conexión pública a la base de Umarti Profesionales (clave publicable: es segura en el navegador;
// los permisos los controla la base con políticas por usuario).
window.PROF = {
  url: "https://tkrnwboyynvbellqnzle.supabase.co",
  key: "sb_publishable_8-kwXpCyuxSUH2s7jUbokA_V9L0fDYM",
  bucket: "prof-fotos",
  sitioBase: "/sitio/?s=",
  profesiones: {
    odontologia: { nombre: "Odontología", color: "#1f8f88", suave: "#e9f6f3", servicio: "Consulta odontológica", titulo: "Tu sonrisa, en buenas manos" },
    contabilidad: { nombre: "Contabilidad", color: "#1e4e79", suave: "#e8eef6", servicio: "Consulta contable", titulo: "Tus números claros y al día" },
    psicologia: { nombre: "Psicología", color: "#7a5c9e", suave: "#f1ecf7", servicio: "Sesión", titulo: "Un espacio para escucharte" },
    abogacia: { nombre: "Abogacía", color: "#3b3b3b", suave: "#efeeea", servicio: "Consulta legal", titulo: "Asesoramiento legal claro y cercano" },
    nutricion: { nombre: "Nutrición", color: "#5a8f2f", suave: "#eef6e6", servicio: "Consulta nutricional", titulo: "Comer mejor, sin dietas imposibles" }
  },
  estados: {
    datos: "Completa tus datos",
    armado: "Estoy armando tu sitio",
    aprobacion: "Tu sitio está listo para revisar",
    cambios: "Aplicando tus cambios",
    publicado: "Publicado",
    pausado: "Pausado"
  }
};
