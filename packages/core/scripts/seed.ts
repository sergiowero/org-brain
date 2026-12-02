import { createEntry, createWorkspace, defaultDbPath, getWorkspace, linkEntries, reindexEmbeddings } from "../src/index.ts";

const NAME = "Demo Retail";
if (getWorkspace("demo-retail")) {
  console.log(`El workspace "${NAME}" ya existe en ${defaultDbPath()}.`);
  process.exit(0);
}
const ws = createWorkspace({ name: NAME, color: "#ec4899", description: "Workspace de ejemplo" });
const w = ws.id;

const ana = createEntry({
  workspaceId: w, collection: "Personas", title: "Ana Gómez", tags: ["area/pagos", "lider-tecnica"],
  properties: {
    equipo: "Payments Core", organizacion: "Digital BU", rol: "Tech Lead",
    experta_en: ["pasarela de pagos", "conciliación", "Stripe"],
    preguntar_sobre: ["reembolsos", "errores de cobro", "arquitectura de checkout"],
    contacto: "@ana.gomez (Slack)",
  },
  body: "Lidera [[Checkout v2]]. Muy rápida respondiendo en Slack por las mañanas.",
});
const luis = createEntry({
  workspaceId: w, collection: "Personas", title: "Luis Pérez", tags: ["area/datos"],
  properties: {
    equipo: "Data Platform", organizacion: "Analytics BU", rol: "Data Engineer",
    experta_en: ["BigQuery", "dbt", "modelo de clientes"],
    preguntar_sobre: ["métricas de churn", "dónde está un dato", "pipelines nocturnos"],
    contacto: "luis.perez@example.com",
  },
});
const marta = createEntry({
  workspaceId: w, collection: "Personas", title: "Marta Ruiz", tags: ["area/producto", "membresias"],
  properties: {
    equipo: "Loyalty", organizacion: "Commercial BU", rol: "Product Manager",
    experta_en: ["programa de membresías", "pricing"],
    preguntar_sobre: ["reglas de negocio de membresías", "roadmap de loyalty"],
  },
});
const checkout = createEntry({
  workspaceId: w, collection: "Proyectos", title: "Checkout v2", tags: ["area/pagos", "estado/activo", "prioridad/alta"],
  properties: { estado: "En curso", owner: "Ana Gómez", stack: ["Next.js", "Node", "Stripe"], repo: "github.com/acme/checkout" },
  body: "Rediseño del flujo de pago. Depende de [[Membresía premium]] para aplicar descuentos.",
});
const loyalty = createEntry({
  workspaceId: w, collection: "Proyectos", title: "Loyalty Revamp", tags: ["area/producto", "membresias", "estado/discovery"],
  properties: { estado: "Discovery", owner: "Marta Ruiz" },
  body: "Nuevo programa de puntos. Ver [[Membresía premium]] y [[Churn]].",
});
createEntry({
  workspaceId: w, collection: "Conceptos", title: "Membresía premium", aliases: ["membresía 354", "354", "plan premium"],
  tags: ["membresias"],
  properties: { significado: "Plan anual de pago con envío gratis y 10% de descuento", sistema: "SAP código 354" },
  body: "En los reportes aparece como **354**. Dueña de negocio: [[Marta Ruiz]].",
});
createEntry({
  workspaceId: w, collection: "Conceptos", title: "Churn", aliases: ["tasa de abandono"], tags: ["area/datos", "metricas"],
  properties: { significado: "% de clientes con membresía que no renuevan en 30 días", contexto: "Lo calcula [[Luis Pérez]] en el modelo de clientes" },
});
createEntry({
  workspaceId: w, collection: "Conceptos", title: "Conciliación", aliases: ["recon"], tags: ["area/pagos"],
  properties: { significado: "Cruce diario entre cobros de la pasarela y el ERP" },
});
linkEntries(ana.id, checkout.id, "trabaja_en");
linkEntries(marta.id, loyalty.id, "owner_de");
linkEntries(luis.id, loyalty.id, "colabora_en");

console.log(`Workspace "${NAME}" creado en ${defaultDbPath()}. Generando embeddings…`);
const n = await reindexEmbeddings();
console.log(`${n} embeddings generados.`);
