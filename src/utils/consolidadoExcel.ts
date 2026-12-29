import type { CellObject, Row } from 'write-excel-file/browser'
import type { Establecimiento, ReporteMes, Servicio } from '@/stores/usuario'

/* -------------------------------------------------------------------------- */
/*  Tipos                                                                      */
/* -------------------------------------------------------------------------- */

export interface DatosConsolidado {
  mes: number // 1-12
  anio: number
  reporte: ReporteMes
  catalogo: Servicio[]
  establecimiento: Establecimiento
}

/* -------------------------------------------------------------------------- */
/*  Constantes de estilo                                                       */
/* -------------------------------------------------------------------------- */

const MESES_NOMBRE = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

const AZUL = '#1565C0'
const AZUL_CLARO = '#E3F2FD'
const GRIS = '#F2F6FB'
const GRIS_VACIO = '#D9D9D9'
const BORDE = '#9DB8D2'
const BLANCO = '#FFFFFF'
const TEXTO = '#0A2A4A'
const GRIS_TEXTO = '#5A7288'
const ROJO = '#C62828'

const DIAS_POR_SEMANA = 7
const COLUMNAS_POR_DIA = 2 // N° ATC | N° ATD
const COLUMNAS_TOTAL_SEMANAL = 2
const INICIALES_DIA = ['D', 'L', 'M', 'M', 'J', 'V', 'S'] as const

/** Ancho total de la tabla más ancha de "Atenciones": servicios + 7 días + total semanal. */
const MAX_COLS = 1 + DIAS_POR_SEMANA * COLUMNAS_POR_DIA + COLUMNAS_TOTAL_SEMANAL
/** Columnas de la tabla de resumen en la pestaña "Consolidado". */
const COLS_CONSOLIDADO = 8

/* -------------------------------------------------------------------------- */
/*  Constructores de celdas                                                    */
/* -------------------------------------------------------------------------- */

const borde = { borderColor: BORDE, borderStyle: 'thin' as const }

/**
 * `write-excel-file` exige que las celdas cubiertas por un `columnSpan`
 * se representen como `null`. Este helper expande la celda y añade los
 * `null` necesarios para ocupar el ancho del span.
 */
function celdasSpan(celda: CellObject): Row {
  const span = celda.columnSpan ?? 1
  const fila: Row = [celda]
  for (let i = 1; i < span; i++) fila.push(null)
  return fila
}

function cabecera(extra: Partial<CellObject>): CellObject {
  return {
    backgroundColor: AZUL,
    textColor: BLANCO,
    fontWeight: 'bold',
    align: 'center',
    alignVertical: 'center',
    wrap: true,
    ...borde,
    ...extra,
  }
}

function subcabecera(value: string): CellObject {
  return {
    value,
    backgroundColor: AZUL_CLARO,
    textColor: TEXTO,
    fontWeight: 'bold',
    fontSize: 9,
    align: 'center',
    alignVertical: 'center',
    wrap: true,
    ...borde,
  }
}

function numero(value: number, extra: Partial<CellObject> = {}): CellObject {
  return {
    value,
    type: Number,
    align: 'center',
    alignVertical: 'center',
    ...borde,
    ...extra,
  }
}

/**
 * Celda numérica que deja el texto vacío cuando el valor es 0,
 * conservando el estilo (fondo, bordes, etc.).
 */
function celdaNumero(value: number, extra: Partial<CellObject> = {}): CellObject {
  const base: CellObject = {
    align: 'center',
    alignVertical: 'center',
    ...borde,
    ...extra,
  }
  if (value === 0) return base
  return { ...base, value, type: Number }
}

function etiqueta(value: string): CellObject {
  return {
    value,
    fontWeight: 'bold',
    align: 'left',
    alignVertical: 'center',
    ...borde,
  }
}

/* -------------------------------------------------------------------------- */
/*  Utilidades                                                                 */
/* -------------------------------------------------------------------------- */

const pad = (n: number) => String(n).padStart(2, '0')

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** "Domingo 1" para el día indicado. */
function etiquetaDia(anio: number, mes: number, dia: number): string {
  const fecha = new Date(anio, mes - 1, dia)
  const wd = new Intl.DateTimeFormat('es', { weekday: 'long' }).format(fecha)
  return `${capitalizar(wd)} ${dia}`
}

/**
 * Devuelve el conjunto de fechas (`YYYY-MM-DD`) que tienen al menos un servicio
 * con atendidos (> 0) o alguna otra actividad registrada en el reporte mensual.
 */
function obtenerDiasConDatos(reporte: ReporteMes): Set<string> {
  const diasConDatos = new Set<string>()
  for (const [fecha, servicios] of Object.entries(reporte.detalle ?? {})) {
    const suma = Object.values(servicios).reduce((a, b) => a + b, 0)
    if (suma > 0) diasConDatos.add(fecha)
  }
  for (const fecha of Object.keys(reporte.otrasActividades ?? {})) {
    diasConDatos.add(fecha)
  }
  return diasConDatos
}

/* -------------------------------------------------------------------------- */
/*  Construcción de filas                                                      */
/* -------------------------------------------------------------------------- */

function construirFilas(
  { mes, anio, reporte, catalogo, establecimiento }: DatosConsolidado,
  diasConDatos: Set<string>,
): Row[] {
  const filas: Row[] = []

  // --- Catálogo por nombre normalizado (evita duplicados por mayúsculas) ---
  const porServicio = new Map<string, Servicio>()
  for (const s of catalogo) porServicio.set(s.servicio.toLowerCase(), s)

  // --- Normalizar el detalle: fecha -> (servicioNormalizado -> atendidos) ---
  const porDia = new Map<string, Map<string, number>>()
  const etiquetas = new Map<
    string,
    { abrev: string; nombre: string; tieneAbrev: boolean }
  >()

  for (const [fecha, servicios] of Object.entries(reporte.detalle ?? {})) {
    const acumulado = new Map<string, number>()

    for (const [servicio, atendidos] of Object.entries(servicios)) {
      const clave = servicio.toLowerCase()
      acumulado.set(clave, (acumulado.get(clave) ?? 0) + atendidos)

      if (!etiquetas.has(clave)) {
        const cat = porServicio.get(clave)
        const abreviatura = (cat?.abreviatura ?? '').trim()
        const nombreServicio = capitalizar(cat?.servicio || servicio)
        etiquetas.set(clave, {
          // Con abreviatura se muestra en MAYÚSCULAS; sin ella, el nombre
          // con la primera letra en mayúscula.
          abrev: abreviatura ? abreviatura.toUpperCase() : nombreServicio,
          nombre: nombreServicio,
          tieneAbrev: Boolean(abreviatura),
        })
      }
    }
    porDia.set(fecha, acumulado)
  }

  const claves = [...etiquetas.keys()].sort((a, b) =>
    (etiquetas.get(a)?.nombre ?? '').localeCompare(etiquetas.get(b)?.nombre ?? ''),
  )

  // --- Semanas de 7 días consecutivos (1-7, 8-14, 15-21, 22-28, 29-fin) ---
  const totalDias = new Date(anio, mes, 0).getDate()
  const semanas: number[][] = []
  for (let inicio = 1; inicio <= totalDias; inicio += DIAS_POR_SEMANA) {
    const semana: number[] = []
    for (let d = inicio; d < inicio + DIAS_POR_SEMANA && d <= totalDias; d++) {
      semana.push(d)
    }
    semanas.push(semana)
  }

  // --- Encabezado del documento ---
  // 1) Año (dato del establecimiento), entre comillas y en negrita.
  const anioTexto = establecimiento.anio.trim()
  filas.push(
    celdasSpan({
      value: anioTexto ? `"${anioTexto}"` : '',
      columnSpan: MAX_COLS,
      fontWeight: 'bold',
      fontSize: 12,
      align: 'center',
      textColor: TEXTO,
    }),
  )
  // Separación.
  filas.push([{ value: '' }])

  // 2) Título: "CONSOLIDADO DE ATENCIONES EN EL <centro de salud>"
  //    (la parte "EN EL ..." solo si hay centro de salud).
  const centro = establecimiento.centroSalud.trim().toUpperCase()
  const titulo = centro
    ? `CONSOLIDADO DE ATENCIONES EN EL ${centro}`
    : 'CONSOLIDADO DE ATENCIONES'
  filas.push(
    celdasSpan({
      value: titulo,
      columnSpan: MAX_COLS,
      fontWeight: 'bold',
      fontSize: 16,
      align: 'center',
      textColor: TEXTO,
    }),
  )

  // 3) "SERUMS <TIPO> - <Mes año>"
  filas.push(
    celdasSpan({
      value: `SERUMS ${establecimiento.tipoSerum.toUpperCase()} - ${MESES_NOMBRE[mes - 1]} ${anio}`,
      columnSpan: MAX_COLS,
      fontWeight: 'bold',
      fontSize: 11,
      align: 'center',
      textColor: AZUL,
    }),
  )
  filas.push([{ value: '' }])

  let mensualATC = 0
  let mensualATD = 0

  // --- Una tabla por semana ---
  for (const semana of semanas) {
    // Fila de días: "Servicios" ocupa 2 filas, cada día 2 columnas.
    const filaDias: Row = celdasSpan(cabecera({ value: 'Servicios', rowSpan: 2 }))
    // Fila de subcabeceras: la 1ª celda es "null" (cubierta por el rowSpan de "Servicios").
    const filaSub: Row = [null]

    for (const d of semana) {
      filaDias.push(...celdasSpan(cabecera({ value: etiquetaDia(anio, mes, d), columnSpan: COLUMNAS_POR_DIA })))
      filaSub.push(subcabecera('N° ATC'), subcabecera('N° ATD'))
    }

    filaDias.push(...celdasSpan(cabecera({ value: 'Total semanal', columnSpan: COLUMNAS_TOTAL_SEMANAL })))
    filaSub.push(subcabecera('N° ATC'), subcabecera('N° ATD'))

    filas.push(filaDias, filaSub)

    // --- Solo los servicios que tienen algún valor en esta semana ---
    // Evita filas completamente vacías (todas sus celdas de la semana en 0).
    const clavesSemana = claves.filter((clave) =>
      semana.some(
        (d) => (porDia.get(`${anio}-${pad(mes)}-${pad(d)}`)?.get(clave) ?? 0) > 0,
      ),
    )

    // Texto de "otras actividades" por día de la semana ("" si no hay).
    const textoOtras = semana.map((d) =>
      (reporte.otrasActividades?.[`${anio}-${pad(mes)}-${pad(d)}`] ?? []).join(
        ', ',
      ),
    )
    const hayOtras = textoOtras.some((t) => t.length > 0)

    // --- Una fila por servicio con datos en la semana ---
    // Los días con otra actividad no tienen atenciones: su casilla se combina
    // verticalmente desde la primera fila (servicio o "Otras actividades") hasta
    // la fila de "Otras actividades", abarcando todos los servicios de la semana.
    const filasBloque = clavesSemana.length + (hayOtras ? 1 : 0)

    clavesSemana.forEach((clave, indiceFila) => {
      const fila: Row = [etiqueta(etiquetas.get(clave)!.abrev)]
      let semanalATC = 0

      for (let i = 0; i < semana.length; i++) {
        const fecha = `${anio}-${pad(mes)}-${pad(semana[i]!)}`
        const texto = textoOtras[i] ?? ''

        if (texto) {
          if (indiceFila === 0) {
            fila.push(
              ...celdasSpan({
                value: texto,
                columnSpan: COLUMNAS_POR_DIA,
                rowSpan: filasBloque,
                align: 'center',
                alignVertical: 'center',
                wrap: true,
                backgroundColor: BLANCO,
                ...borde,
              }),
            )
          } else {
            fila.push(null, null)
          }
          continue
        }

        const valor = porDia.get(fecha)?.get(clave) ?? 0
        semanalATC += valor
        // Gris si el día no tiene ningún servicio rellenado; blanco si tiene al menos uno.
        const fondo = diasConDatos.has(fecha) ? BLANCO : GRIS_VACIO
        // ATC y ATD son iguales (así lo define el negocio). 0 = celda sin texto.
        fila.push(
          celdaNumero(valor, { backgroundColor: fondo }),
          celdaNumero(valor, { backgroundColor: fondo }),
        )
      }

      fila.push(celdaNumero(semanalATC), celdaNumero(semanalATC))
      mensualATC += semanalATC
      mensualATD += semanalATC

      filas.push(fila)
    })

    // --- Fila "Otras actividades" de la semana ---
    if (hayOtras) {
      const filaOtras: Row = [etiqueta('Otras actividades')]
      for (let i = 0; i < semana.length; i++) {
        const fecha = `${anio}-${pad(mes)}-${pad(semana[i]!)}`
        const texto = textoOtras[i] ?? ''
        const fondo = diasConDatos.has(fecha) ? BLANCO : GRIS_VACIO

        if (texto) {
          if (clavesSemana.length === 0) {
            // Sin servicios en la semana: la combinación empieza aquí mismo.
            filaOtras.push(
              ...celdasSpan({
                value: texto,
                columnSpan: COLUMNAS_POR_DIA,
                align: 'center',
                alignVertical: 'center',
                wrap: true,
                backgroundColor: fondo,
                ...borde,
              }),
            )
          } else {
            // Cubierta por la celda combinada que empieza en el primer servicio.
            filaOtras.push(null, null)
          }
        } else {
          filaOtras.push(
            { backgroundColor: fondo, ...borde },
            { backgroundColor: fondo, ...borde },
          )
        }
      }
      filaOtras.push({ value: '' }, { value: '' })
      filas.push(filaOtras)
    }

    filas.push([{ value: '' }])
  }

  // --- Total mensual ---
  const estiloTotal: Partial<CellObject> = {
    backgroundColor: GRIS,
    fontWeight: 'bold',
    ...borde,
  }
  filas.push([
    ...celdasSpan({ value: 'Total mensual', columnSpan: MAX_COLS - 2, align: 'right', ...estiloTotal }),
    numero(mensualATC, estiloTotal),
    numero(mensualATD, estiloTotal),
  ])

  // --- Leyenda ---
  filas.push([{ value: '' }])
  filas.push(celdasSpan({ value: 'Leyenda', columnSpan: MAX_COLS, fontWeight: 'bold', textColor: TEXTO }))
  filas.push(
    celdasSpan({
      value: 'N° ATC = Número de Atenciones   |   N° ATD = Número de Atendidos',
      columnSpan: MAX_COLS,
      textColor: GRIS_TEXTO,
    }),
  )
  for (const clave of claves) {
    const info = etiquetas.get(clave)!
    // Solo se listan los servicios que tienen una abreviatura propia.
    if (!info.tieneAbrev) continue
    filas.push(
      celdasSpan({
        value: `${info.abrev} = ${info.nombre}`,
        columnSpan: MAX_COLS,
        textColor: GRIS_TEXTO,
      }),
    )
  }

  return filas
}

/**
 * Construye la hoja "Asistencias":
 * - Título con modalidad, red y proceso.
 * - Fila distribuida con MICRO RED, MES y AÑO (etiqueta en negrita, valor sin negrita).
 * - Tabla de datos del profesional (PROCESO, DNI, APELLIDOS Y NOMBRES, PROFESIÓN,
 *   REGIÓN, EST. DE SALUD, FECHA DE INICIO, FALTAS/TARDANZAS).
 * - Tabla diaria con números del 1 al 28/29/30/31, iniciales L..D y "M" en días con registro.
 */
export function construirFilasAsistencias(
  mes: number,
  anio: number,
  diasConDatos: Set<string>,
  establecimiento: Establecimiento,
): Row[] {
  const totalDias = new Date(anio, mes, 0).getDate()
  const totalCols = 1 + totalDias
  const filas: Row[] = []

  const modalidad = (establecimiento.tipoSerum ?? '').toUpperCase()
  const red = (establecimiento.redSalud ?? '').trim().toUpperCase()
  const proceso = (establecimiento.procesoSerum ?? '').trim().toUpperCase()

  // Título con salto de línea.
  filas.push(
    celdasSpan({
      value: `ASISTENCIA SERUMS MODALIDAD ${modalidad}\nRED ${red} PROCESO ${proceso}`,
      columnSpan: totalCols,
      fontWeight: 'bold',
      fontSize: 12,
      align: 'center',
      alignVertical: 'center',
      wrap: true,
      height: 36,
      textColor: TEXTO,
    }),
  )
  filas.push([{ value: '' }])

  // Fila distribuida en 3 columnas con espacios intermedios:
  // etiqueta en negrita y valor sin negrita.
  const etiquetaInline = (value: string, span = 1): Row =>
    celdasSpan({ value, columnSpan: span, fontWeight: 'bold', align: 'left', alignVertical: 'center', textColor: TEXTO })
  const valorInline = (value: string, span = 1): Row =>
    celdasSpan({ value, columnSpan: span, align: 'left', alignVertical: 'center', textColor: TEXTO })

  filas.push([
    ...etiquetaInline('MICRO RED:', 1),
    ...valorInline((establecimiento.microRed ?? '').trim(), 5),
    ...celdasSpan({ value: '', columnSpan: 3 }),
    ...etiquetaInline('MES:', 2),
    ...valorInline(MESES_NOMBRE[mes - 1] ?? '', 4),
    ...celdasSpan({ value: '', columnSpan: 3 }),
    ...etiquetaInline('AÑO:', 2),
    ...valorInline(String(anio), 3),
  ])
  filas.push([{ value: '' }])

  // Tabla de datos del profesional (distribuida en las 1 + totalDias columnas).
  const spanFaltas = totalDias - 24
  filas.push([
    cabecera({ value: 'PROCESO', height: 28 }),
    ...celdasSpan(cabecera({ value: 'DNI', columnSpan: 3 })),
    ...celdasSpan(cabecera({ value: 'APELLIDOS Y NOMBRES', columnSpan: 6 })),
    ...celdasSpan(cabecera({ value: 'PROFESIÓN', columnSpan: 4 })),
    ...celdasSpan(cabecera({ value: 'REGIÓN', columnSpan: 3 })),
    ...celdasSpan(cabecera({ value: 'EST. DE SALUD', columnSpan: 5 })),
    ...celdasSpan(cabecera({ value: 'FECHA DE INICIO', columnSpan: 3 })),
    ...celdasSpan(cabecera({ value: 'FALTAS/TARDANZAS', columnSpan: spanFaltas })),
  ])

  const celdaDato = (value: string, span = 1): Row =>
    celdasSpan({
      value: value.trim(),
      columnSpan: span,
      align: 'center',
      alignVertical: 'center',
      wrap: true,
      ...borde,
    })

  filas.push([
    ...celdaDato(establecimiento.procesoSerum ?? '', 1),
    ...celdaDato(establecimiento.dni ?? '', 3),
    ...celdaDato(establecimiento.apellidosNombres ?? '', 6),
    ...celdaDato(establecimiento.profesion ?? '', 4),
    ...celdaDato(establecimiento.region ?? '', 3),
    ...celdaDato(establecimiento.centroSalud ?? '', 5),
    ...celdaDato(establecimiento.fechaInicio ?? '', 3),
    ...celdaDato('Ninguno', spanFaltas),
  ])
  filas.push([{ value: '' }])

  // Tabla de Observaciones (~60% del ancho) antes de la tabla de los días.
  const colsObservaciones = Math.round(totalCols * 0.6)
  filas.push(
    celdasSpan(
      cabecera({
        value: 'OBSERVACIONES',
        columnSpan: colsObservaciones,
        align: 'left',
      }),
    ),
  )
  filas.push(
    celdasSpan({
      value: '',
      columnSpan: colsObservaciones,
      backgroundColor: BLANCO,
      ...borde,
    }),
  )
  filas.push([{ value: '' }])

  // Tabla diaria de asistencias.
  const filaNumeros: Row = [{ value: '' }]
  const filaDias: Row = [subcabecera('DÍA')]
  const filaTurno: Row = [
    {
      value: 'TURNO',
      fontWeight: 'bold',
      backgroundColor: AZUL_CLARO,
      textColor: TEXTO,
      align: 'center',
      alignVertical: 'center',
      ...borde,
    },
  ]

  for (let d = 1; d <= totalDias; d++) {
    const fecha = `${anio}-${pad(mes)}-${pad(d)}`
    const diaSemana = new Date(anio, mes - 1, d).getDay()
    const tieneRegistro = diasConDatos.has(fecha)
    const esDomingo = diaSemana === 0

    filaNumeros.push(cabecera({ value: d, type: Number }))
    filaDias.push({
      ...subcabecera(INICIALES_DIA[diaSemana] ?? ''),
      ...(esDomingo ? { textColor: ROJO } : {}),
    })
    filaTurno.push({
      value: tieneRegistro ? 'M' : '',
      ...(tieneRegistro ? { fontWeight: 'bold' as const } : {}),
      textColor: TEXTO,
      backgroundColor: AZUL_CLARO,
      align: 'center',
      alignVertical: 'center',
      ...borde,
    })
  }

  filas.push(filaNumeros, filaDias, filaTurno)

  return filas
}

function celdaEtiquetaInfo(valor: string, span = 1): Row {
  return celdasSpan({
    value: valor,
    columnSpan: span,
    backgroundColor: AZUL_CLARO,
    textColor: TEXTO,
    fontWeight: 'bold',
    align: 'left',
    alignVertical: 'center',
    ...borde,
  })
}

function celdaValorInfo(valor: string, span = 1): Row {
  return celdasSpan({
    value: valor.trim(),
    columnSpan: span,
    align: 'left',
    alignVertical: 'center',
    ...borde,
  })
}

/**
 * Construye la primera hoja "Consolidado" con el resumen de extramurales,
 * intramurales, trabajo remoto, otras actividades y fórmula de total.
 */
export function construirFilasConsolidado({
  mes,
  anio,
  reporte,
  catalogo,
  establecimiento,
}: DatosConsolidado): Row[] {
  const porServicio = new Map<string, Servicio>()
  for (const s of catalogo) porServicio.set(s.servicio.toLowerCase(), s)

  let totalExtramural = 0
  let totalIntramural = 0
  for (const serviciosDia of Object.values(reporte.detalle ?? {})) {
    for (const [servicio, atendidos] of Object.entries(serviciosDia)) {
      const cat = porServicio.get(servicio.toLowerCase())
      if (cat?.tipo === 'ext') totalExtramural += atendidos
      else totalIntramural += atendidos
    }
  }

  // Otras actividades: total de registros (día + actividad) del mes.
  let totalOtras = 0
  for (const actividades of Object.values(reporte.otrasActividades ?? {})) {
    totalOtras += actividades.length
  }

  const filas: Row[] = []

  // Título principal en mayúsculas.
  const proceso = (establecimiento.procesoSerum ?? '').trim().toUpperCase()
  const titulo = proceso
    ? `CONSOLIDADO DE ATENCIONES - ATENDIDOS Y OTRAS ACTIVIDADES REALIZADAS POR LOS PROFESIONALES SERUMS ${proceso}`
    : 'CONSOLIDADO DE ATENCIONES - ATENDIDOS Y OTRAS ACTIVIDADES REALIZADAS POR LOS PROFESIONALES SERUMS'
  filas.push(
    celdasSpan({
      value: titulo,
      columnSpan: COLS_CONSOLIDADO,
      fontWeight: 'bold',
      fontSize: 13,
      align: 'center',
      alignVertical: 'center',
      wrap: true,
      height: 34,
      textColor: TEXTO,
    }),
  )
  filas.push([{ value: '' }])

  // 3 bloques en columnas paralelas con una columna vacía de separación entre cada uno:
  // Col A-B: Red, Micro Red, Mes | Col C: espacio | Col D-E: Puesto, Proceso | Col F: espacio | Col G-H: Apellidos, Profesión
  const bloque1: Array<[string, string]> = [
    ['RED DE SALUD:', establecimiento.redSalud ?? ''],
    ['MICRO RED:', establecimiento.microRed ?? ''],
    ['MES:', `${MESES_NOMBRE[mes - 1]} - ${anio}`],
  ]
  const bloque2: Array<[string, string]> = [
    ['PUESTO DE SALUD:', establecimiento.centroSalud ?? ''],
    ['PROCESO DE SERUM:', establecimiento.procesoSerum ?? ''],
  ]
  const bloque3: Array<[string, string]> = [
    ['APELLIDOS Y NOMBRES:', establecimiento.apellidosNombres ?? ''],
    ['PROFESIÓN:', establecimiento.profesion ?? ''],
  ]

  const filasInfo = Math.max(bloque1.length, bloque2.length, bloque3.length)
  for (let i = 0; i < filasInfo; i++) {
    const b1 = bloque1[i]
    const b2 = bloque2[i]
    const b3 = bloque3[i]
    filas.push([
      ...(b1 ? [...celdaEtiquetaInfo(b1[0]), ...celdaValorInfo(b1[1])] : [{ value: '' }, { value: '' }]),
      { value: '' },
      ...(b2 ? [...celdaEtiquetaInfo(b2[0]), ...celdaValorInfo(b2[1])] : [{ value: '' }, { value: '' }]),
      { value: '' },
      ...(b3 ? [...celdaEtiquetaInfo(b3[0]), ...celdaValorInfo(b3[1])] : [{ value: '' }, { value: '' }]),
    ])
  }
  filas.push([{ value: '' }])

  // 3ra sección: tabla de resumen
  filas.push([
    cabecera({ value: 'IPRESS / ESTABLECIMIENTO', rowSpan: 2, height: 42 }),
    ...celdasSpan(
      cabecera({
        value: 'ACTIVIDAD DEL PROFESIONAL (EXTRAMURALES)',
        columnSpan: 2,
      }),
    ),
    ...celdasSpan(
      cabecera({
        value: 'ATENCIONES Y ATENDIDOS POR PROFESIONAL (INTRAMURALES)',
        columnSpan: 2,
      }),
    ),
    cabecera({
      value: 'ATENCIONES Y ATENDIDOS POR EL PROFESIONAL (TRABAJO REMOTO)',
      rowSpan: 2,
    }),
    cabecera({
      value: 'OTRAS ACTIVIDADES RELACIONADAS CON LA ATENCIÓN',
      rowSpan: 2,
    }),
    cabecera({ value: 'TOTAL', rowSpan: 2 }),
  ])

  filas.push([
    null,
    subcabecera('N° Atenciones'),
    subcabecera('N° Atendidos'),
    subcabecera('N° Atenciones'),
    subcabecera('N° Atendidos'),
    null,
    null,
    null,
  ])

  const filaDato = filas.length + 1
  filas.push([
    {
      value: (establecimiento.centroSalud ?? '').trim(),
      align: 'left',
      alignVertical: 'center',
      wrap: true,
      ...borde,
    },
    numero(totalExtramural),
    numero(totalExtramural),
    numero(totalIntramural),
    numero(totalIntramural),
    numero(0),
    numero(totalOtras),
    {
      value: `=SUM(B${filaDato},D${filaDato},F${filaDato},G${filaDato})`,
      type: 'Formula',
      fontWeight: 'bold',
      backgroundColor: GRIS,
      align: 'center',
      alignVertical: 'center',
      ...borde,
    },
  ])

  return filas
}

/* -------------------------------------------------------------------------- */
/*  Exportación                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Genera y descarga el Excel "Consolidado de atenciones" para el mes indicado,
 * con las pestañas "Consolidado", "Atenciones" y "Asistencias".
 * Se ejecuta en el navegador; `write-excel-file` se carga bajo demanda.
 */
export async function exportarConsolidado(datos: DatosConsolidado): Promise<void> {
  const writeXlsxFile = (await import('write-excel-file/browser')).default

  const filasConsolidado = construirFilasConsolidado(datos)
  const columnasConsolidado = [
    { width: 28 },
    { width: 16 },
    { width: 14 },
    { width: 20 },
    { width: 16 },
    { width: 24 },
    { width: 24 },
    { width: 20 },
  ]

  const diasConDatos = obtenerDiasConDatos(datos.reporte)
  const filasAtenciones = construirFilas(datos, diasConDatos)
  const columnasAtenciones = [
    { width: 22 },
    ...Array.from({ length: MAX_COLS - 1 }, () => ({ width: 9 })),
  ]

  const totalDias = new Date(datos.anio, datos.mes, 0).getDate()
  const filasAsistencias = construirFilasAsistencias(
    datos.mes,
    datos.anio,
    diasConDatos,
    datos.establecimiento,
  )
  const columnasAsistencias = [
    { width: 14 },
    ...Array.from({ length: totalDias }, () => ({ width: 5 })),
  ]

  const nombreArchivo = `Consolidado ${MESES_NOMBRE[datos.mes - 1]} ${datos.anio}.xlsx`

  await writeXlsxFile([
    { sheet: 'Consolidado', data: filasConsolidado, columns: columnasConsolidado },
    { sheet: 'Atenciones', data: filasAtenciones, columns: columnasAtenciones },
    { sheet: 'Asistencias', data: filasAsistencias, columns: columnasAsistencias },
  ]).toFile(nombreArchivo)
}
