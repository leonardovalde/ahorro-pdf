import { useState } from "react";
import { pdf } from "@react-pdf/renderer";
import { AhorroPDF, type TamanoHoja, type Orientacion } from "./AhorroPDF";

type Frecuencia = "diaria" | "semanal" | "quincenal" | "mensual";

export default function AhorroForm() {
  const [titulo, setTitulo] = useState("Mi Plan de Ahorro");
  const [meta, setMeta] = useState<number | "">(1000000);
  const [aportes, setAportes] = useState<number | "">(12);
  const [modo, setModo] = useState<"igual" | "exponencial">("igual");
  const [oscuro, setOscuro] = useState(false);
  const [usarFecha, setUsarFecha] = useState(false);
  const [fechaInicio, setFechaInicio] = useState(() => new Date().toISOString().slice(0, 10));
  const [frecuencia, setFrecuencia] = useState<Frecuencia>("mensual");
  const [tamano, setTamano] = useState<TamanoHoja>("A4");
  const [orientacion, setOrientacion] = useState<Orientacion>("portrait");
  const [loading, setLoading] = useState(false);

  const metaNum = meta || 0;
  const aportesNum = Number(aportes) || 1;

  async function handleGenerar() {
    if (!meta || !aportes) return;
    setLoading(true);
    const blob = await pdf(
      <AhorroPDF
        titulo={titulo}
        meta={meta}
        aportes={aportesNum}
        modo={modo}
        oscuro={oscuro}
        fechaInicio={usarFecha ? fechaInicio : undefined}
        frecuencia={usarFecha ? frecuencia : undefined}
        tamano={tamano}
        orientacion={orientacion}
      />
    ).toBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${titulo.replace(/\s+/g, "_")}_${modo === "igual" ? "lineal" : "expo"}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    setLoading(false);
  }

  return (
    <div className="form-container">
      <div className="field">
        <label>Título del PDF</label>
        <input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      </div>

      <div className="field">
        <label>Meta de ahorro ($)</label>
        <input
          type="number" min={1} value={meta}
          onChange={(e) => setMeta(e.target.value === "" ? "" : Number(e.target.value))}
        />
      </div>

      <div className="field">
        <label>Número de aportes</label>
        <input
          type="number" min={1} max={365} value={aportes}
          onChange={(e) => setAportes(e.target.value === "" ? "" : Number(e.target.value))}
        />
      </div>

      <div className="field">
        <label>Tipo de aportes</label>
        <div className="toggle-group">
          <button type="button" className={modo === "igual" ? "active" : ""} onClick={() => setModo("igual")}>
            Cuotas iguales
          </button>
          <button type="button" className={modo === "exponencial" ? "active" : ""} onClick={() => setModo("exponencial")}>
            Exponencial
          </button>
        </div>
      </div>

      <div className="field row">
        <div className="field" style={{flex: 1}}>
          <label>Tamaño de hoja</label>
          <select value={tamano} onChange={(e) => setTamano(e.target.value as TamanoHoja)}>
            <option value="A4">A4</option>
            <option value="LETTER">Carta (Letter)</option>
            <option value="LEGAL">Oficio (Legal)</option>
          </select>
        </div>
        <div className="field" style={{flex: 1}}>
          <label>Orientación</label>
          <div className="toggle-group">
            <button type="button" className={orientacion === "portrait" ? "active" : ""} onClick={() => setOrientacion("portrait")}>
              Vertical
            </button>
            <button type="button" className={orientacion === "landscape" ? "active" : ""} onClick={() => setOrientacion("landscape")}>
              Horizontal
            </button>
          </div>
        </div>
      </div>

      <div className="field">
        <label className="checkbox-label">
          <input type="checkbox" checked={usarFecha} onChange={(e) => setUsarFecha(e.target.checked)} />
          Mostrar fechas en las celdas
        </label>
      </div>

      {usarFecha && (
        <>
          <div className="field">
            <label>Fecha de inicio</label>
            <input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} />
          </div>
          <div className="field">
            <label>Frecuencia</label>
            <select value={frecuencia} onChange={(e) => setFrecuencia(e.target.value as Frecuencia)}>
              <option value="diaria">Diaria</option>
              <option value="semanal">Semanal</option>
              <option value="quincenal">Quincenal</option>
              <option value="mensual">Mensual</option>
            </select>
          </div>
        </>
      )}

      <div className="field">
        <label className="checkbox-label">
          <input type="checkbox" checked={oscuro} onChange={(e) => setOscuro(e.target.checked)} />
          Modo oscuro
        </label>
      </div>

      <div className="preview">
        {modo === "igual" ? (
          <p>Aporte por cuota: <strong>${(metaNum / aportesNum).toLocaleString("es-CO", { maximumFractionDigits: 0 })}</strong></p>
        ) : (
          <p>Los aportes crecen hasta alcanzar <strong>${metaNum.toLocaleString("es-CO")}</strong></p>
        )}
      </div>

      <button onClick={handleGenerar} disabled={loading || !meta || !aportes}>
        {loading ? "Generando..." : "Descargar PDF"}
      </button>
    </div>
  );
}
