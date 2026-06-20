import { useState, useCallback } from "react";

// ─── DESIGN TOKENS ────────────────────────────────────────────────────────────
const C = {
  bg: "#0D1B2A", surface: "#132338", surfaceHigh: "#1A2E45", border: "#1E3A54",
  accent: "#00A878", accentSoft: "#00A87820", warning: "#F5A623",
  danger: "#E84855", eligible: "#00A878", restricted: "#F5A623", ineligible: "#E84855",
  text: "#E8F0F7", textSec: "#8BA3BC", textMuted: "#4A6580", blue: "#2196F3",
};

// ─── MOTOR DE ELEGIBILIDADE ───────────────────────────────────────────────────
const KW_ELIGIBLE = [
  "organização da sociedade civil","osc","ict privada","instituição de ciência",
  "entidade privada sem fins lucrativos","associação","fundação privada",
  "pesquisa e desenvolvimento","pd&i","telecomunicações","conectividade",
  "inovação tecnológica","sustentabilidade","socioambiental","amazônia",
  "zona franca","comunidades tradicionais","quilombola","educação tecnológica",
  "software","hardware","redes","infraestrutura digital","inclusão digital",
];
const KW_RESTRICTED = ["empresa","pessoa jurídica de direito privado com fins lucrativos","microempresa","mei"];
const KW_INELIGIBLE = ["distribuição de lucros","dividendos","fins lucrativos","empresa comercial","político-partidário"];

function analyzeEligibility(text) {
  if (!text) return { status: "INDEFINIDO", score: 0, alerts: [], matches: [] };
  const lower = text.toLowerCase();
  for (const kw of KW_INELIGIBLE) {
    if (lower.includes(kw)) return { status: "INELEGÍVEL", score: -100, alerts: [`Vedação: "${kw}"`], matches: [] };
  }
  let score = 0; const matches = []; const alerts = [];
  for (const kw of KW_ELIGIBLE) { if (lower.includes(kw)) { score += 10; matches.push(kw); } }
  for (const kw of KW_RESTRICTED) { if (lower.includes(kw)) { score -= 5; alerts.push(`Cláusula restritiva: "${kw}" — verificar art. 33 Lei 13.019/2014`); } }
  if (score >= 20) return { status: "ELEGÍVEL", score, alerts, matches };
  if (score >= 5)  return { status: "RESTRITO", score, alerts, matches };
  return { status: "INDEFINIDO", score, alerts, matches };
}

// ─── DADOS SEED ───────────────────────────────────────────────────────────────
const SEED = [
  { id:"s1", codPrograma:"26298-2026-0003", orgao:"UFRA", categorias:"Termo de Fomento | PD&I | Amazônia", titulo:"Desenvolvimento Tecnológico e Inovação — Amazônia Legal", objeto:"Fomento a projetos de PD&I voltados ao desenvolvimento sustentável da região amazônica, aceita OSC e ICT privada credenciada.", dataFim:"2026-07-31", valorTotal:3500000, valorTeto:700000, criteriosJulgamento:"Mérito técnico (40%), Adequação ao objeto (30%), Capacidade institucional (20%), Contrapartida (10%)", fonte:"Transferegov (seed)", prioridade:"ALTA" },
  { id:"s2", codPrograma:"26404-2026-0007", orgao:"UFABC", categorias:"Convênio | IA | Pesquisa Aplicada", titulo:"Inteligência Artificial e Sistemas Embarcados — SJC", objeto:"Convênio para desenvolvimento de soluções de IA aplicada à indústria 4.0. Aceita ICT privada credenciada MCTI.", dataFim:"2026-08-15", valorTotal:5000000, valorTeto:1000000, criteriosJulgamento:"Excelência técnica (50%), Inovação (30%), Impacto econômico-regional (20%)", fonte:"Transferegov (seed)", prioridade:"ALTA" },
  { id:"s3", codPrograma:"24000-2026-0041", orgao:"CAPES/DIEA", categorias:"Termo de Fomento | Educação | UAB", titulo:"Tecnologias Educacionais para o Sistema UAB", objeto:"Desenvolvimento e implantação de plataformas digitais de apoio ao ensino a distância. OSC com histórico em gestão educacional.", dataFim:"2026-09-30", valorTotal:8000000, valorTeto:1500000, criteriosJulgamento:"Viabilidade técnica (35%), Alcance social (35%), Capacidade de execução (30%)", fonte:"Transferegov (seed)", prioridade:"ALTA" },
  { id:"s4", codPrograma:"24205-2026-0012", orgao:"FINEP", categorias:"Subvenção | Inovação | Conectividade", titulo:"Conectividade Rural — Norte e Nordeste", objeto:"Subvenção para projetos de infraestrutura de telecomunicações em áreas rurais. Exige ANATEL/SCM ou SLP.", dataFim:"2026-06-30", valorTotal:20000000, valorTeto:3000000, criteriosJulgamento:"Impacto social (40%), Viabilidade técnica (30%), Sustentabilidade financeira (30%)", fonte:"FINEP (seed)", prioridade:"MÉDIA" },
  { id:"s5", codPrograma:"26000-2026-0088", orgao:"MEC", categorias:"Emenda Parlamentar RP7 | Educação", titulo:"Qualificação Profissional — Amazônia e Carajás", objeto:"Emenda parlamentar RP7 para cursos de qualificação profissional em tecnologia. Avaliar risco político-jurídico.", dataFim:"2026-12-31", valorTotal:1200000, valorTeto:1200000, criteriosJulgamento:"Critérios definidos pelo parlamentar autor", fonte:"Transferegov — RP7 (seed)", prioridade:"BAIXA", risco:"Emenda RP7 — avaliar risco político-legal antes de propor (código 24000 MGI, não MCTI)." },
];

// ─── API PORTAL DA TRANSPARÊNCIA ──────────────────────────────────────────────
const CNPJ_EVERESTE = "25014157000105";

async function fetchEmendas(apiKey, ano = 2025) {
  // Endpoint confirmado: 401 com chave inválida = endpoint existe
  const url = `https://api.portaldatransparencia.gov.br/api-de-dados/emendas?ano=${ano}&pagina=1&tamanhoPagina=20`;
  const res = await fetch(url, { headers: { "chave-api-dados": apiKey, "Accept": "application/json" } });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err["Erro na API"] || `HTTP ${res.status}`);
  }
  return res.json();
}

async function fetchConveniosByCNPJ(apiKey, ano = 2025) {
  // Busca convênios onde Evereste é beneficiário
  const url = `https://api.portaldatransparencia.gov.br/api-de-dados/convenios?cnpjFavorecido=${CNPJ_EVERESTE}&dataInicio=01%2F01%2F${ano}&pagina=1&tamanhoPagina=20`;
  const res = await fetch(url, { headers: { "chave-api-dados": apiKey, "Accept": "application/json" } });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err["Erro na API"] || `HTTP ${res.status}`);
  }
  return res.json();
}

async function fetchEmendasByCNPJ(apiKey, ano = 2025) {
  // Emendas favorecendo o CNPJ do Evereste
  const url = `https://api.portaldatransparencia.gov.br/api-de-dados/emendas?cnpjFavorecido=${CNPJ_EVERESTE}&ano=${ano}&pagina=1&tamanhoPagina=20`;
  const res = await fetch(url, { headers: { "chave-api-dados": apiKey, "Accept": "application/json" } });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err["Erro na API"] || `HTTP ${res.status}`);
  }
  return res.json();
}

// Normaliza resultado da API Transparência → formato interno
function normalizeEmenda(item) {
  return {
    id: `transp-emenda-${item.numero || item.codigoEmenda || Math.random()}`,
    codPrograma: item.codigoEmenda || item.numero || "—",
    orgao: item.nomeOrgaoUGE || item.unidadeOrcamentaria?.nome || "Portal Transparência",
    categorias: `Emenda ${item.tipoEmenda || ""} | ${item.funcao?.nome || ""}`.trim().replace(/\|$/, ""),
    titulo: item.descricao || item.objeto || `Emenda ${item.numero || ""}`,
    objeto: item.objeto || item.descricao || "Sem descrição disponível",
    dataFim: item.dataFimVigencia || null,
    valorTotal: item.valorEmpenhado || item.valorPago || null,
    valorTeto: item.valorEmpenhado || null,
    criteriosJulgamento: "Definido pelo parlamentar autor",
    fonte: "Portal da Transparência (API)",
    prioridade: "MÉDIA",
    risco: item.tipoEmenda === "3" ? "Emenda individual RP7 — verificar risco político antes de submeter proposta." : null,
    rawData: item,
  };
}

function normalizeConvenio(item) {
  return {
    id: `transp-conv-${item.numero || Math.random()}`,
    codPrograma: item.numero || "—",
    orgao: item.concedente?.nome || item.orgaoConcedente || "Portal Transparência",
    categorias: `Convênio | ${item.modalidade || ""}`.trim().replace(/\|$/, ""),
    titulo: item.objeto || `Convênio ${item.numero || ""}`,
    objeto: item.objeto || "Sem descrição disponível",
    dataFim: item.dataFimVigencia || null,
    valorTotal: item.valorConvenio || null,
    valorTeto: item.valorConvenio || null,
    criteriosJulgamento: "Conforme plano de trabalho aprovado",
    fonte: "Portal da Transparência (API)",
    prioridade: "ALTA",
    rawData: item,
  };
}

// ─── ANÁLISE IA (Claude via Anthropic API) ───────────────────────────────────
async function analisarEditalIA(texto) {
  const prompt = `Você é o Especialista Sênior em Captação do Instituto Evereste (OSC sem fins lucrativos, CNPJ 25.014.157/0001-05, credenciada CATI/MCTI Res.776/2023 e CAPDA, licenças ANATEL SLP e SCM, ISO 9001).
Analise o edital e responda SOMENTE com JSON válido neste formato exato (sem markdown, sem texto extra):
{"status":"ELEGÍVEL|RESTRITO|INELEGÍVEL","orgao":"string","objeto":"string 1 frase","valorTotal":number|null,"valorTeto":number|null,"dataFim":"dd/mm/aaaa|null","criteriosJulgamento":"string","justificativa":"string 2-3 frases citando Lei 13.019/2014","alertasLegais":["string"],"matchesEstatuto":["string"],"contrapartida":"string|null","pi":"string|null","recomendacao":"string"}

EDITAL:
${texto.slice(0, 4000)}`;

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-4-6", max_tokens: 1000, messages: [{ role: "user", content: prompt }] }),
  });
  const data = await res.json();
  const raw = data.content?.find(b => b.type === "text")?.text || "{}";
  return JSON.parse(raw.replace(/```json|```/g, "").trim());
}

// ─── COMPONENTES ─────────────────────────────────────────────────────────────

function Badge({ status }) {
  const MAP = {
    "ELEGÍVEL":   { bg:"#00A87822", color:C.eligible,   label:"✓ ELEGÍVEL" },
    "RESTRITO":   { bg:"#F5A62322", color:C.restricted, label:"⚠ RESTRITO" },
    "INELEGÍVEL": { bg:"#E8485522", color:C.ineligible, label:"✗ INELEGÍVEL" },
    "INDEFINIDO": { bg:"#4A658022", color:C.textMuted,  label:"? INDEFINIDO" },
    "ALTA":       { bg:"#00A87822", color:C.eligible,   label:"↑ ALTA" },
    "MÉDIA":      { bg:"#F5A62322", color:C.restricted, label:"→ MÉDIA" },
    "BAIXA":      { bg:"#4A658022", color:C.textMuted,  label:"↓ BAIXA" },
  };
  const s = MAP[status] || MAP["INDEFINIDO"];
  return <span style={{ background:s.bg, color:s.color, border:`1px solid ${s.color}40`, borderRadius:4, padding:"2px 8px", fontSize:11, fontWeight:700, letterSpacing:"0.04em", whiteSpace:"nowrap" }}>{s.label}</span>;
}

function BRL(v) {
  if (!v) return "—";
  return new Intl.NumberFormat("pt-BR", { style:"currency", currency:"BRL", maximumFractionDigits:0 }).format(v);
}

function Section({ title, children }) {
  return (
    <div style={{ background:C.surface, border:`1px solid ${C.border}`, borderRadius:8, overflow:"hidden", marginBottom:12 }}>
      <div style={{ padding:"9px 14px", borderBottom:`1px solid ${C.border}`, fontSize:10, fontWeight:700, color:C.textMuted, letterSpacing:"0.08em", textTransform:"uppercase" }}>{title}</div>
      <div style={{ padding:14 }}>{children}</div>
    </div>
  );
}

function Row({ label, value, hl }) {
  return (
    <div style={{ display:"flex", gap:8, marginBottom:7, alignItems:"flex-start" }}>
      <span style={{ fontSize:12, color:C.textMuted, whiteSpace:"nowrap", minWidth:130 }}>{label}:</span>
      <span style={{ fontSize:12, color:hl ? C.warning : C.text, flex:1 }}>{value}</span>
    </div>
  );
}

function ProgramCard({ prog, onSelect, selected }) {
  const analysis = analyzeEligibility(prog.objeto + " " + prog.titulo + " " + (prog.categorias || ""));
  const status = prog.status || analysis.status;
  const borderColor = status === "ELEGÍVEL" ? C.eligible : status === "RESTRITO" ? C.restricted : C.textMuted;
  return (
    <div onClick={() => onSelect(prog)} style={{ background:selected ? C.surfaceHigh : C.surface, border:`1px solid ${selected ? C.accent : C.border}`, borderLeft:`3px solid ${borderColor}`, borderRadius:8, padding:"13px 15px", cursor:"pointer", transition:"border-color 0.15s" }}>
      <div style={{ display:"flex", justifyContent:"space-between", gap:8 }}>
        <div style={{ flex:1 }}>
          <div style={{ fontSize:10, color:C.textMuted, fontFamily:"monospace", marginBottom:3 }}>{prog.codPrograma} · {prog.orgao}</div>
          <div style={{ fontSize:13, fontWeight:600, color:C.text, lineHeight:1.3 }}>{prog.titulo}</div>
          <div style={{ fontSize:11, color:C.textSec, marginTop:3 }}>{prog.categorias}</div>
        </div>
        <div style={{ display:"flex", flexDirection:"column", gap:4, alignItems:"flex-end" }}>
          <Badge status={status} />
          {prog.prioridade && <Badge status={prog.prioridade} />}
        </div>
      </div>
      <div style={{ display:"flex", gap:14, marginTop:9, fontSize:12 }}>
        <span style={{ color:C.accent, fontWeight:700 }}>{BRL(prog.valorTeto)}</span>
        <span style={{ color:C.textMuted }}>teto/proposta</span>
        <span style={{ color:C.textMuted, marginLeft:"auto" }}>
          {prog.dataFim ? new Date(prog.dataFim).toLocaleDateString("pt-BR") : "—"}
        </span>
      </div>
    </div>
  );
}

function DetailPanel({ prog, onClose }) {
  if (!prog) return (
    <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center", color:C.textMuted, fontSize:13, flexDirection:"column", gap:8 }}>
      <div style={{ fontSize:28 }}>📋</div>
      <div>Selecione um programa para ver a análise completa</div>
    </div>
  );
  const analysis = analyzeEligibility(prog.objeto + " " + prog.titulo + " " + (prog.categorias || ""));
  const status = prog.status || analysis.status;

  return (
    <div style={{ flex:1, overflowY:"auto", display:"flex", flexDirection:"column" }}>
      {/* Header */}
      <div style={{ background:C.surfaceHigh, padding:"14px 18px", borderBottom:`1px solid ${C.border}`, position:"sticky", top:0, zIndex:2 }}>
        <div style={{ display:"flex", justifyContent:"space-between" }}>
          <span style={{ fontSize:10, color:C.textMuted, fontFamily:"monospace" }}>{prog.codPrograma} · {prog.fonte}</span>
          <button onClick={onClose} style={{ background:"none", border:"none", color:C.textMuted, cursor:"pointer", fontSize:16, lineHeight:1 }}>✕</button>
        </div>
        <div style={{ fontSize:15, fontWeight:700, color:C.text, marginTop:4, lineHeight:1.3 }}>{prog.titulo}</div>
        <div style={{ display:"flex", gap:8, marginTop:8 }}>
          <Badge status={status} />
          {prog.prioridade && <Badge status={prog.prioridade} />}
        </div>
      </div>

      <div style={{ padding:"14px 18px 24px", flex:1 }}>
        {/* A */}
        <Section title="A. Resumo de Elegibilidade">
          <Row label="Órgão Concedente" value={prog.orgao} />
          <Row label="Instrumento" value={prog.categorias} />
          <div style={{ background:C.bg, borderRadius:6, padding:11, fontSize:12, color:C.textSec, lineHeight:1.6 }}>
            {prog.justificativa || `Análise automática: ${analysis.matches.length} critério(s) de elegibilidade identificado(s): ${analysis.matches.slice(0,4).join(", ")}${analysis.matches.length > 4 ? "..." : ""}. Comparado com Estatuto Social, credenciamentos CATI/CAPDA e perfil de atuação do Evereste.`}
          </div>
          {(analysis.alerts.length > 0 || prog.alertasLegais?.length > 0) && (
            <div style={{ background:"#F5A62310", border:`1px solid ${C.warning}40`, borderRadius:6, padding:10, marginTop:8 }}>
              <div style={{ fontSize:10, fontWeight:700, color:C.warning, marginBottom:5 }}>⚠ ALERTAS LEGAIS</div>
              {(prog.alertasLegais || analysis.alerts).map((a,i) => <div key={i} style={{ fontSize:12, color:C.warning, marginBottom:3 }}>• {a}</div>)}
            </div>
          )}
          {prog.risco && (
            <div style={{ background:"#E8485510", border:`1px solid ${C.danger}40`, borderRadius:6, padding:10, marginTop:8 }}>
              <div style={{ fontSize:10, fontWeight:700, color:C.danger, marginBottom:4 }}>⛔ RISCO</div>
              <div style={{ fontSize:12, color:C.danger }}>{prog.risco}</div>
            </div>
          )}
        </Section>

        {/* B */}
        <Section title="B. Análise Técnica e de Risco">
          <div style={{ fontSize:12, color:C.textSec, lineHeight:1.6, marginBottom:10 }}><strong style={{ color:C.text }}>Objeto:</strong> {prog.objeto}</div>
          <Row label="Contrapartida" value={prog.contrapartida || "Não identificada — verificar edital completo"} />
          <Row label="Prop. Intelectual" value={prog.pi || "Aplicar Marco Legal C&T, Art. 9º §2º — exigir retenção de DA pelo Evereste"} hl />
          {prog.matchesEstatuto?.length > 0 && (
            <div style={{ display:"flex", flexWrap:"wrap", gap:5, marginTop:6 }}>
              {prog.matchesEstatuto.map((m,i) => <span key={i} style={{ background:C.accentSoft, color:C.accent, borderRadius:4, padding:"2px 7px", fontSize:11 }}>{m}</span>)}
            </div>
          )}
        </Section>

        {/* C — Quadro Resumo */}
        <Section title="C. Quadro Resumo">
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}>
            <tbody>
              {[
                ["Órgão", prog.orgao],
                ["Objeto", (prog.objeto || "").slice(0,150) + ((prog.objeto || "").length > 150 ? "..." : "")],
                ["Valor Total", BRL(prog.valorTotal)],
                ["Valor Teto (por proposta)", BRL(prog.valorTeto)],
                ["Prazo de Submissão", prog.dataFim ? (prog.dataFim.includes("-") ? new Date(prog.dataFim).toLocaleDateString("pt-BR") : prog.dataFim) : "—"],
                ["Critérios de Julgamento", prog.criteriosJulgamento || "—"],
                ["Fonte dos Dados", prog.fonte || "—"],
              ].map(([k,v],i) => (
                <tr key={i} style={{ borderBottom:`1px solid ${C.border}` }}>
                  <td style={{ padding:"7px 10px 7px 0", color:C.textMuted, whiteSpace:"nowrap", verticalAlign:"top", width:"38%" }}>{k}</td>
                  <td style={{ padding:"7px 0", color:C.text }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        {prog.recomendacao && (
          <div style={{ background:`${C.accent}15`, border:`1px solid ${C.accent}40`, borderRadius:8, padding:13 }}>
            <div style={{ fontSize:10, fontWeight:700, color:C.accent, marginBottom:5 }}>▶ PRÓXIMO PASSO</div>
            <div style={{ fontSize:13, color:C.text }}>{prog.recomendacao}</div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── TAB: PORTAL DA TRANSPARÊNCIA ────────────────────────────────────────────
function TabTransparencia({ onAddPrograms }) {
  const [apiKey, setApiKey] = useState("");
  const [ano, setAno] = useState("2025");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState("emendas-cnpj"); // emendas-cnpj | convenios-cnpj | emendas-geral

  const MODES = [
    { key:"emendas-cnpj",   label:"Emendas p/ Evereste", desc:`CNPJ ${CNPJ_EVERESTE}` },
    { key:"convenios-cnpj", label:"Convênios do Evereste", desc:`beneficiário CNPJ` },
    { key:"emendas-geral",  label:"Emendas (geral)", desc:"todas em aberto" },
  ];

  async function handleSearch() {
    if (!apiKey.trim()) { setError("Informe sua chave da API do Portal da Transparência."); return; }
    setLoading(true); setError(null); setResults(null);
    try {
      let data, normalized;
      if (mode === "emendas-cnpj") {
        data = await fetchEmendasByCNPJ(apiKey, ano);
        normalized = (Array.isArray(data) ? data : data?.data || []).map(normalizeEmenda);
      } else if (mode === "convenios-cnpj") {
        data = await fetchConveniosByCNPJ(apiKey, ano);
        normalized = (Array.isArray(data) ? data : data?.data || []).map(normalizeConvenio);
      } else {
        data = await fetchEmendas(apiKey, ano);
        normalized = (Array.isArray(data) ? data : data?.data || []).map(normalizeEmenda);
      }
      setResults({ raw: data, normalized, total: normalized.length });
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }

  function addAll() {
    if (results?.normalized?.length) {
      onAddPrograms(results.normalized);
      setResults(prev => ({ ...prev, added: true }));
    }
  }

  return (
    <div style={{ flex:1, overflowY:"auto", padding:24 }}>
      <div style={{ maxWidth:720, margin:"0 auto" }}>

        {/* Instruções de obtenção da chave */}
        <div style={{ background:`${C.blue}15`, border:`1px solid ${C.blue}40`, borderRadius:8, padding:14, marginBottom:20, fontSize:12, lineHeight:1.7 }}>
          <div style={{ fontWeight:700, color:C.blue, marginBottom:6 }}>🔑 Como obter sua chave gratuita</div>
          <ol style={{ margin:0, paddingLeft:18, color:C.textSec }}>
            <li>Acesse <strong style={{ color:C.text }}>portaldatransparencia.gov.br/api</strong></li>
            <li>Clique em "Solicite sua chave de API" e preencha com e-mail institucional</li>
            <li>A chave é enviada imediatamente por e-mail — sem custo</li>
            <li>Cole abaixo para consultar emendas e convênios do Evereste em tempo real</li>
          </ol>
          <div style={{ marginTop:8, color:C.textMuted, fontSize:11 }}>
            ⚠ A chave não é armazenada — fica apenas na memória desta sessão.
          </div>
        </div>

        {/* Formulário */}
        <div style={{ background:C.surface, border:`1px solid ${C.border}`, borderRadius:8, padding:18, marginBottom:16 }}>
          <div style={{ fontSize:12, color:C.textMuted, marginBottom:8 }}>Chave da API (portaldatransparencia.gov.br)</div>
          <input
            type="password"
            value={apiKey}
            onChange={e => setApiKey(e.target.value)}
            placeholder="Cole sua chave aqui..."
            style={{ width:"100%", background:C.bg, border:`1px solid ${C.border}`, borderRadius:6, padding:"9px 12px", color:C.text, fontSize:13, boxSizing:"border-box", outline:"none", fontFamily:"monospace" }}
          />

          <div style={{ display:"flex", gap:8, marginTop:12, flexWrap:"wrap" }}>
            {MODES.map(m => (
              <button key={m.key} onClick={() => setMode(m.key)} style={{
                background:mode === m.key ? C.accent : C.surfaceHigh,
                color:mode === m.key ? "#fff" : C.textSec,
                border:`1px solid ${mode === m.key ? C.accent : C.border}`,
                borderRadius:6, padding:"7px 13px", fontSize:12, fontWeight:600, cursor:"pointer",
              }}>
                {m.label}<br />
                <span style={{ fontSize:10, opacity:0.7 }}>{m.desc}</span>
              </button>
            ))}
          </div>

          <div style={{ display:"flex", gap:10, marginTop:12, alignItems:"center" }}>
            <select value={ano} onChange={e => setAno(e.target.value)} style={{ background:C.bg, border:`1px solid ${C.border}`, borderRadius:6, padding:"8px 12px", color:C.text, fontSize:13, cursor:"pointer" }}>
              {["2026","2025","2024","2023"].map(y => <option key={y}>{y}</option>)}
            </select>
            <button onClick={handleSearch} disabled={loading} style={{ background:loading ? C.surfaceHigh : C.accent, color:loading ? C.textMuted : "#fff", border:"none", borderRadius:8, padding:"10px 22px", fontSize:13, fontWeight:700, cursor:loading ? "not-allowed" : "pointer" }}>
              {loading ? "⏳ Consultando..." : "Consultar API"}
            </button>
          </div>
        </div>

        {/* Erro */}
        {error && (
          <div style={{ background:"#E8485512", border:`1px solid ${C.danger}40`, borderRadius:8, padding:14, fontSize:13, color:C.danger, marginBottom:12 }}>
            <strong>Erro:</strong> {error}
            {error.includes("inválida") && <div style={{ marginTop:6, fontSize:12 }}>→ Verifique se a chave foi digitada corretamente e se já foi ativada no e-mail.</div>}
          </div>
        )}

        {/* Resultados */}
        {results && (
          <div>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
              <div style={{ fontSize:13, color:C.textSec }}><strong style={{ color:C.text }}>{results.total}</strong> registro(s) retornado(s)</div>
              {results.total > 0 && !results.added && (
                <button onClick={addAll} style={{ background:C.accent, color:"#fff", border:"none", borderRadius:6, padding:"8px 16px", fontSize:12, fontWeight:700, cursor:"pointer" }}>
                  + Adicionar todos ao Painel
                </button>
              )}
              {results.added && <span style={{ color:C.accent, fontSize:12, fontWeight:600 }}>✓ Adicionados ao Painel</span>}
            </div>

            {results.total === 0 && (
              <div style={{ background:C.surface, border:`1px solid ${C.border}`, borderRadius:8, padding:20, textAlign:"center", color:C.textMuted, fontSize:13 }}>
                Nenhum registro encontrado para o CNPJ do Evereste neste ano.<br />
                <span style={{ fontSize:12, marginTop:4, display:"block" }}>Isso é normal — confirma que não há emendas/convênios vigentes no período consultado.</span>
              </div>
            )}

            {results.normalized.map((p, i) => (
              <div key={i} style={{ background:C.surface, border:`1px solid ${C.border}`, borderLeft:`3px solid ${C.accent}`, borderRadius:8, padding:"12px 15px", marginBottom:8 }}>
                <div style={{ display:"flex", justifyContent:"space-between", gap:8 }}>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:10, color:C.textMuted, fontFamily:"monospace" }}>{p.codPrograma} · {p.orgao}</div>
                    <div style={{ fontSize:13, fontWeight:600, color:C.text, marginTop:2 }}>{p.titulo}</div>
                    <div style={{ fontSize:11, color:C.textSec, marginTop:2 }}>{p.categorias}</div>
                  </div>
                  <div style={{ textAlign:"right" }}>
                    <div style={{ fontSize:15, fontWeight:700, color:C.accent }}>{BRL(p.valorTotal)}</div>
                    {p.risco && <span style={{ fontSize:10, color:C.warning }}>⚠ RP7</span>}
                  </div>
                </div>
              </div>
            ))}

            {/* Raw JSON para auditoria */}
            <details style={{ marginTop:16 }}>
              <summary style={{ fontSize:12, color:C.textMuted, cursor:"pointer" }}>Ver JSON bruto da API (auditoria)</summary>
              <pre style={{ background:C.bg, borderRadius:6, padding:12, fontSize:10, color:C.textSec, overflowX:"auto", marginTop:8, maxHeight:300 }}>
                {JSON.stringify(results.raw, null, 2)}
              </pre>
            </details>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── TAB: ANÁLISE IA ──────────────────────────────────────────────────────────
function TabAnalise({ onAddProgram }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  async function handleAnalyze() {
    if (!text.trim()) return;
    setLoading(true); setResult(null); setError(null);
    try {
      const r = await analisarEditalIA(text);
      setResult(r);
      const prog = {
        id: `ia-${Date.now()}`,
        codPrograma: `ANÁLISE-${Date.now().toString().slice(-6)}`,
        orgao: r.orgao || "Não identificado",
        categorias: "Análise Manual IA",
        titulo: r.objeto || "Edital Analisado",
        objeto: r.objeto || text.slice(0, 200),
        dataFim: r.dataFim,
        valorTotal: r.valorTotal,
        valorTeto: r.valorTeto,
        criteriosJulgamento: r.criteriosJulgamento || "—",
        fonte: "Análise IA (Claude)",
        prioridade: r.status === "ELEGÍVEL" ? "ALTA" : "MÉDIA",
        status: r.status,
        justificativa: r.justificativa,
        alertasLegais: r.alertasLegais || [],
        matchesEstatuto: r.matchesEstatuto || [],
        contrapartida: r.contrapartida,
        pi: r.pi,
        recomendacao: r.recomendacao,
      };
      onAddProgram(prog);
    } catch(e) { setError("Erro: " + e.message); }
    setLoading(false);
  }

  return (
    <div style={{ flex:1, overflowY:"auto", padding:24 }}>
      <div style={{ maxWidth:800, margin:"0 auto" }}>
        <div style={{ fontSize:13, color:C.textSec, marginBottom:12 }}>
          Cole o texto do edital ou chamamento público. A IA analisará elegibilidade, riscos legais e propriedade intelectual com base no perfil do Evereste.
        </div>
        <textarea
          value={text} onChange={e => setText(e.target.value)}
          placeholder="Cole aqui o texto completo do edital: objeto, critérios de elegibilidade, documentação obrigatória, modalidade de parceria..."
          style={{ width:"100%", minHeight:300, background:C.surface, border:`1px solid ${C.border}`, borderRadius:8, padding:14, color:C.text, fontSize:13, lineHeight:1.7, resize:"vertical", outline:"none", fontFamily:"inherit", boxSizing:"border-box" }}
        />
        <div style={{ display:"flex", gap:12, alignItems:"center", marginTop:10, marginBottom:16 }}>
          <button onClick={handleAnalyze} disabled={loading || !text.trim()} style={{ background:loading ? C.surfaceHigh : C.accent, color:loading ? C.textMuted : "#fff", border:"none", borderRadius:8, padding:"11px 22px", fontSize:13, fontWeight:700, cursor:loading ? "not-allowed" : "pointer" }}>
            {loading ? "⏳ Analisando..." : "🔍 Analisar com IA"}
          </button>
          <span style={{ fontSize:11, color:C.textMuted }}>{text.length > 0 && `${text.length} chars — até 4.000 enviados`}</span>
        </div>

        {error && <div style={{ background:"#E8485512", border:`1px solid ${C.danger}40`, borderRadius:8, padding:12, color:C.danger, fontSize:13, marginBottom:12 }}>{error}</div>}

        {result && (
          <div style={{ background:C.surface, border:`1px solid ${C.border}`, borderRadius:10, overflow:"hidden" }}>
            <div style={{ background:C.surfaceHigh, padding:"13px 16px", borderBottom:`1px solid ${C.border}`, display:"flex", alignItems:"center", gap:10 }}>
              <Badge status={result.status} />
              <span style={{ fontSize:14, fontWeight:600, color:C.text }}>{result.orgao}</span>
            </div>
            <div style={{ padding:16, display:"flex", flexDirection:"column", gap:12 }}>
              <Row label="Objeto" value={result.objeto} />
              <Row label="Justificativa" value={result.justificativa} />
              <div style={{ display:"flex", gap:20 }}>
                <div><span style={{ fontSize:12, color:C.textMuted }}>Total: </span><span style={{ fontSize:14, fontWeight:700, color:C.accent }}>{BRL(result.valorTotal)}</span></div>
                <div><span style={{ fontSize:12, color:C.textMuted }}>Teto: </span><span style={{ fontSize:14, fontWeight:700, color:C.accent }}>{BRL(result.valorTeto)}</span></div>
              </div>
              {result.alertasLegais?.length > 0 && (
                <div style={{ background:"#F5A62310", borderRadius:6, padding:10 }}>
                  {result.alertasLegais.map((a,i) => <div key={i} style={{ fontSize:12, color:C.warning }}>⚠ {a}</div>)}
                </div>
              )}
              <Row label="Contrapartida" value={result.contrapartida || "—"} />
              <Row label="PI" value={result.pi || "—"} hl />
              {result.recomendacao && (
                <div style={{ background:`${C.accent}15`, borderRadius:6, padding:11 }}>
                  <div style={{ fontSize:10, fontWeight:700, color:C.accent, marginBottom:4 }}>▶ PRÓXIMO PASSO</div>
                  <div style={{ fontSize:13, color:C.text }}>{result.recomendacao}</div>
                </div>
              )}
              <div style={{ fontSize:11, color:C.textMuted, borderTop:`1px solid ${C.border}`, paddingTop:10 }}>✓ Programa adicionado ao Painel — acesse a aba para ver análise completa.</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── APP ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [programs, setPrograms] = useState(SEED);
  const [selected, setSelected] = useState(null);
  const [tab, setTab] = useState("painel");
  const [filter, setFilter] = useState("TODOS");
  const [search, setSearch] = useState("");

  const addPrograms = useCallback((list) => {
    setPrograms(prev => {
      const ids = new Set(prev.map(p => p.id));
      return [...list.filter(p => !ids.has(p.id)), ...prev];
    });
    setTab("painel");
  }, []);

  const addProgram = useCallback((prog) => {
    setPrograms(prev => [prog, ...prev.filter(p => p.id !== prog.id)]);
    setSelected(prog);
    setTab("painel");
  }, []);

  const FILTERS = ["TODOS","ELEGÍVEL","RESTRITO","ALTA","MÉDIA","BAIXA"];

  const filtered = programs.filter(p => {
    const a = analyzeEligibility(p.objeto + " " + p.titulo + " " + (p.categorias||""));
    const status = p.status || a.status;
    const ok_filter = filter === "TODOS" || status === filter || p.prioridade === filter;
    const ok_search = !search || [p.titulo, p.orgao, p.objeto, p.categorias].join(" ").toLowerCase().includes(search.toLowerCase());
    return ok_filter && ok_search;
  });

  const stats = {
    total: programs.length,
    elegiveis: programs.filter(p => { const a = analyzeEligibility(p.objeto+" "+p.titulo); return (p.status||a.status)==="ELEGÍVEL"; }).length,
    altas: programs.filter(p => p.prioridade==="ALTA").length,
    api: programs.filter(p => p.fonte?.includes("API")).length,
  };

  const TABS = [
    { key:"painel",        label:"📋 Painel de Programas" },
    { key:"transparencia", label:"🔌 API Transparência" },
    { key:"analise",       label:"🤖 Analisar Edital (IA)" },
  ];

  return (
    <div style={{ background:C.bg, minHeight:"100vh", fontFamily:"'Inter',system-ui,sans-serif", color:C.text, display:"flex", flexDirection:"column" }}>

      {/* HEADER */}
      <header style={{ background:C.surface, borderBottom:`1px solid ${C.border}`, padding:"12px 22px", display:"flex", alignItems:"center", gap:14 }}>
        <div style={{ width:34, height:34, background:C.accent, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, flexShrink:0 }}>▲</div>
        <div>
          <div style={{ fontSize:14, fontWeight:700, letterSpacing:"-0.02em" }}>Instituto Evereste — Captação Federal</div>
          <div style={{ fontSize:10, color:C.textMuted }}>CNPJ 25.014.157/0001-05 · Painel MVP v2.0 · Portal da Transparência integrado</div>
        </div>
        <div style={{ marginLeft:"auto", display:"flex", gap:20 }}>
          {[
            { label:"Programas", value:stats.total },
            { label:"Elegíveis", value:stats.elegiveis, color:C.eligible },
            { label:"Alta Prior.", value:stats.altas, color:C.blue },
            { label:"Via API", value:stats.api, color:C.warning },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ textAlign:"right" }}>
              <div style={{ fontSize:18, fontWeight:800, color:color||C.text, lineHeight:1 }}>{value}</div>
              <div style={{ fontSize:9, color:C.textMuted, marginTop:1 }}>{label}</div>
            </div>
          ))}
        </div>
      </header>

      {/* TABS */}
      <div style={{ background:C.surface, borderBottom:`1px solid ${C.border}`, padding:"0 22px", display:"flex" }}>
        {TABS.map(({ key, label }) => (
          <button key={key} onClick={() => setTab(key)} style={{ background:"none", border:"none", borderBottom:`2px solid ${tab===key ? C.accent : "transparent"}`, color:tab===key ? C.text : C.textMuted, padding:"11px 15px", fontSize:12, fontWeight:tab===key ? 700 : 400, cursor:"pointer", transition:"all 0.15s" }}>{label}</button>
        ))}
      </div>

      {/* CONTEÚDO */}
      <div style={{ flex:1, display:"flex", overflow:"hidden", height:"calc(100vh - 108px)" }}>

        {tab === "painel" && (
          <>
            {/* Lista */}
            <div style={{ width:370, borderRight:`1px solid ${C.border}`, display:"flex", flexDirection:"column", overflow:"hidden" }}>
              <div style={{ padding:"11px 14px", borderBottom:`1px solid ${C.border}` }}>
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar órgão, objeto, palavra-chave..." style={{ width:"100%", background:C.bg, border:`1px solid ${C.border}`, borderRadius:6, padding:"7px 11px", color:C.text, fontSize:12, boxSizing:"border-box", outline:"none" }} />
                <div style={{ display:"flex", gap:5, marginTop:8, flexWrap:"wrap" }}>
                  {FILTERS.map(f => (
                    <button key={f} onClick={() => setFilter(f)} style={{ background:filter===f ? C.accent : C.surfaceHigh, color:filter===f ? "#fff" : C.textSec, border:`1px solid ${filter===f ? C.accent : C.border}`, borderRadius:4, padding:"3px 9px", fontSize:10, fontWeight:600, cursor:"pointer" }}>{f}</button>
                  ))}
                </div>
              </div>
              <div style={{ flex:1, overflowY:"auto", padding:10, display:"flex", flexDirection:"column", gap:7 }}>
                {filtered.length === 0 && <div style={{ color:C.textMuted, fontSize:12, textAlign:"center", marginTop:24 }}>Nenhum programa encontrado.</div>}
                {filtered.map(p => <ProgramCard key={p.id} prog={p} onSelect={setSelected} selected={selected?.id === p.id} />)}
                <div style={{ padding:"10px 4px", borderTop:`1px solid ${C.border}`, marginTop:4, fontSize:10, color:C.textMuted, lineHeight:1.6 }}>
                  <strong style={{ color:C.warning }}>Dados seed:</strong> 5 programas mapeados anteriormente. Use a aba "API Transparência" para dados em tempo real com sua chave gratuita.
                </div>
              </div>
            </div>

            {/* Detalhe */}
            <DetailPanel prog={selected} onClose={() => setSelected(null)} />
          </>
        )}

        {tab === "transparencia" && <TabTransparencia onAddPrograms={addPrograms} />}
        {tab === "analise" && <TabAnalise onAddProgram={addProgram} />}
      </div>

      {/* FOOTER */}
      <div style={{ borderTop:`1px solid ${C.border}`, padding:"7px 22px", background:C.surface, display:"flex", gap:14, fontSize:10, color:C.textMuted }}>
        <span>Cred. CATI Res. 776/2023 · CAPDA Dec. 10.521/2020 · ISO 9001:2015</span>
        <span style={{ marginLeft:"auto" }}>API: Anthropic Claude + Portal da Transparência · Lei 13.019/2014 · Marco Legal C&T</span>
      </div>
    </div>
  );
}
