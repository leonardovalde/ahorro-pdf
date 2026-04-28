import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

type Frecuencia = "diaria" | "semanal" | "quincenal" | "mensual";
export type TamanoHoja = "A4" | "LETTER" | "LEGAL";
export type Orientacion = "portrait" | "landscape";

// Dimensiones en puntos (pt) descontando padding 36 en cada lado
const DIMENSIONES: Record<TamanoHoja, { w: number; h: number }> = {
  A4:     { w: 595 - 72, h: 842 - 72 },
  LETTER: { w: 612 - 72, h: 792 - 72 },
  LEGAL:  { w: 612 - 72, h: 1008 - 72 },
};

const MONEDA_MIN = 100;
const ceil100 = (n: number) => Math.max(MONEDA_MIN, Math.ceil(n / MONEDA_MIN) * MONEDA_MIN);

function calcularAportes(meta: number, n: number, modo: "igual" | "exponencial") {
  let aportes: number[];
  if (modo === "igual") {
    const cuota = ceil100(meta / n);
    aportes = Array(n).fill(cuota);
  } else {
    const k = meta / ((n * (n + 1)) / 2);
    aportes = Array.from({ length: n }, (_, i) => ceil100(k * (i + 1)));
  }

  // Distribuir el exceso restando $100 de los aportes más grandes (de atrás hacia adelante)
  let exceso = aportes.reduce((a, b) => a + b, 0) - meta;
  for (let i = aportes.length - 1; i >= 0 && exceso > 0; i--) {
    const reducir = Math.min(exceso, aportes[i] - MONEDA_MIN);
    aportes[i] -= reducir;
    exceso -= reducir;
  }

  return aportes;
}

function calcularFechas(inicio: string, n: number, frecuencia: Frecuencia): string[] {
  const diasPorFrecuencia: Record<Frecuencia, number> = {
    diaria: 1,
    semanal: 7,
    quincenal: 15,
    mensual: 30,
  };
  const dias = diasPorFrecuencia[frecuencia];
  const base = new Date(inicio + "T12:00:00");
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(base);
    if (frecuencia === "mensual") {
      d.setMonth(d.getMonth() + i);
    } else {
      d.setDate(d.getDate() + i * dias);
    }
    return d.toLocaleDateString("es-CO", { day: "2-digit", month: "short" });
  });
}

interface Props {
  titulo: string;
  meta: number;
  aportes: number;
  modo: "igual" | "exponencial";
  oscuro: boolean;
  fechaInicio?: string;
  frecuencia?: Frecuencia;
  tamano: TamanoHoja;
  orientacion: Orientacion;
}

export function AhorroPDF({ titulo, meta, aportes, modo, oscuro, fechaInicio, frecuencia, tamano, orientacion }: Props) {
  const dim = orientacion === "landscape"
    ? { w: DIMENSIONES[tamano].h, h: DIMENSIONES[tamano].w }
    : DIMENSIONES[tamano];
  const bg = oscuro ? "#0f0f1a" : "#ffffff";
  const bgCard = oscuro ? "#1e1e35" : "#f0f4ff";
  const bgGrid = oscuro ? "#1a1a2e" : "#ffffff";
  const textPrimary = oscuro ? "#ffffff" : "#1a1a2e";
  const textSecondary = oscuro ? "#aaaacc" : "#666666";
  const borderColor = oscuro ? "#3a3a5c" : "#555555";

  const styles = StyleSheet.create({
    page: { padding: 36, fontFamily: "Helvetica", backgroundColor: bg },
    titulo: { fontSize: 20, fontFamily: "Helvetica-Bold", marginBottom: 4, color: textPrimary },
    subtitulo: { fontSize: 10, color: textSecondary, marginBottom: 16 },
    resumen: { flexDirection: "row", gap: 10, marginBottom: 20 },
    card: { flex: 1, backgroundColor: bgCard, borderRadius: 6, padding: 10 },
    cardLabel: { fontSize: 7, color: textSecondary, marginBottom: 2, textTransform: "uppercase" },
    cardValue: { fontSize: 13, fontFamily: "Helvetica-Bold", color: textPrimary },
    gridWrapper: { borderTopWidth: 1, borderLeftWidth: 1, borderColor },
    fila: { flexDirection: "row" },
    celda: {
      flex: 1,
      borderRightWidth: 1,
      borderBottomWidth: 1,
      borderColor,
      backgroundColor: bgGrid,
      padding: "8 6",
      alignItems: "center",
      justifyContent: "center",
    },
    celdaNum: { fontSize: 7, color: textSecondary, marginBottom: 2 },
    celdaFecha: { fontSize: 7, color: textSecondary, marginBottom: 2 },
    celdaValor: { fontSize: 12, fontFamily: "Helvetica-Bold", color: textPrimary },
  });

  const fmt = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 0 });

  const valores = calcularAportes(meta, aportes, modo);
  const fechas = fechaInicio && frecuencia ? calcularFechas(fechaInicio, aportes, frecuencia) : null;

  const cols = aportes <= 20 ? 4 : aportes <= 50 ? 5 : 6;
  // En landscape caben más columnas
  const colsEfectivos = orientacion === "landscape" ? cols + 2 : cols;

  const filas: { num: number; aporte: number; fecha?: string }[][] = [];
  for (let i = 0; i < valores.length; i += colsEfectivos) {
    const row = Array.from({ length: colsEfectivos }, (_, j) => {
      const idx = i + j;
      return idx < valores.length
        ? { num: idx + 1, aporte: valores[idx], fecha: fechas?.[idx] }
        : { num: -1, aporte: -1 };
    });
    filas.push(row);
  }

  const ALTO_ENCABEZADO = 160;
  const ALTO_FILA = 38;
  const FILAS_PRIMERA = Math.floor((dim.h - ALTO_ENCABEZADO) / ALTO_FILA);
  const FILAS_RESTO = Math.floor(dim.h / ALTO_FILA);

  const paginas: typeof filas[] = [];
  paginas.push(filas.slice(0, FILAS_PRIMERA));
  for (let i = FILAS_PRIMERA; i < filas.length; i += FILAS_RESTO) {
    paginas.push(filas.slice(i, i + FILAS_RESTO));
  }

  return (
    <Document>
      {paginas.map((grupo, pi) => (
        <Page key={pi} size={tamano} orientation={orientacion} style={styles.page}>
          {pi === 0 && (
            <>
              <Text style={styles.titulo}>{titulo}</Text>
              <Text style={styles.subtitulo}>
                {modo === "igual" ? "Cuotas iguales" : "Cuotas exponenciales"} · {aportes} aportes · Meta: ${fmt(meta)}
              </Text>
              <View style={styles.resumen}>
                <View style={styles.card}>
                  <Text style={styles.cardLabel}>Meta total</Text>
                  <Text style={styles.cardValue}>${fmt(meta)}</Text>
                </View>
                <View style={styles.card}>
                  <Text style={styles.cardLabel}>Aportes</Text>
                  <Text style={styles.cardValue}>{aportes}</Text>
                </View>
                <View style={styles.card}>
                  <Text style={styles.cardLabel}>{modo === "igual" ? "Valor por aporte" : "Primer aporte"}</Text>
                  <Text style={styles.cardValue}>${fmt(valores[0])}</Text>
                </View>
              </View>
            </>
          )}

          <View style={styles.gridWrapper}>
            {grupo.map((row, ri) => (
              <View key={ri} style={styles.fila}>
                {row.map((f, ci) => (
                  <View key={ci} style={styles.celda}>
                    {f.num !== -1 && (
                      <>
                        {f.fecha ? (
                          <Text style={styles.celdaFecha}>{f.fecha}</Text>
                        ) : (
                          <Text style={styles.celdaNum}>#{f.num}</Text>
                        )}
                        <Text style={styles.celdaValor}>${fmt(f.aporte)}</Text>
                      </>
                    )}
                  </View>
                ))}
              </View>
            ))}
          </View>
        </Page>
      ))}
    </Document>
  );
}
