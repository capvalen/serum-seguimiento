import { ref } from 'vue'
import { defineStore } from 'pinia'

export interface Servicio {
  servicio: string
  abreviatura: string
  tipo?: 'int' | 'ext'
}

/** Datos del establecimiento de salud y del profesional SERUMS. */
export interface Establecimiento {
  anio: string
  redSalud: string
  microRed: string
  centroSalud: string
  tipoSerum: 'remunerada' | 'equivalente'
  procesoSerum: string
  apellidosNombres: string
  profesion: string
  dni: string
  region: string
  fechaInicio: string
}

function establecimientoPorDefecto(): Establecimiento {
  return {
    anio: '',
    redSalud: '',
    microRed: '',
    centroSalud: '',
    tipoSerum: 'remunerada',
    procesoSerum: '',
    apellidosNombres: '',
    profesion: '',
    dni: '',
    region: '',
    fechaInicio: '',
  }
}

/** Resultado del reporte diario que devuelve `/api/reporte/:correo/dia/:fecha`. */
export interface ReporteDia {
  fecha: string
  total: number
  servicios: Record<string, number>
  /** Actividades del día sin atención a pacientes. */
  otrasActividades: string[]
}

/** Resultado del reporte mensual que devuelve `/api/reporte/:correo/mes/:anioMes`. */
export interface ReporteMes {
  mes: string
  total: number
  /** Total de atendidos por día: { "2026-03-02": 3, ... } */
  dias: Record<string, number>
  /** Desglose por día y servicio: { "2026-03-02": { "triaje": 4 }, ... } */
  detalle: Record<string, Record<string, number>>
  servicios: Record<string, number>
  /** Otras actividades por día: { "2026-03-02": ["Capacitación informática"] } */
  otrasActividades: Record<string, string[]>
}

/** Clave usada para persistir el correo en localStorage. */
export const KV_CORREO = 'kv_correo'

/**
 * Store global del usuario autenticado.
 * Guarda el correo y los servicios que devuelve `/api/datos/:correo`.
 */
export const useUsuarioStore = defineStore('usuario', () => {
  const correo = ref(localStorage.getItem(KV_CORREO) ?? '')
  const servicios = ref<Servicio[]>([])
  const otrasActividades = ref<string[]>([])
  const reporteMes = ref<ReporteMes | null>(null)
  const establecimiento = ref<Establecimiento>(establecimientoPorDefecto())

  /** Guarda los datos recibidos desde la API y persiste el correo. */
  function setDatos(
    email: string,
    nuevosServicios: Servicio[],
    nuevoEstablecimiento?: Partial<Establecimiento>,
    nuevasOtrasActividades?: string[],
  ) {
    correo.value = email
    servicios.value = nuevosServicios
    otrasActividades.value = nuevasOtrasActividades ?? []
    if (nuevoEstablecimiento) {
      establecimiento.value = {
        ...establecimientoPorDefecto(),
        ...nuevoEstablecimiento,
      }
    }
    localStorage.setItem(KV_CORREO, email)
  }

  /**
   * Carga el correo, los servicios, las otras actividades y el establecimiento
   * desde `/api/datos/:correo`.
   * Útil al entrar directo a una ruta (p. ej. `/bienvenido`) sin pasar por el login.
   */
  async function cargarDatos() {
    if (!correo.value) return
    const res = await fetch(`/api/datos/${encodeURIComponent(correo.value)}`)
    if (!res.ok) return
    const datos = (await res.json()) as {
      servicios?: Servicio[]
      establecimiento?: Partial<Establecimiento>
      otrasActividades?: string[]
    }
    servicios.value = datos.servicios ?? []
    otrasActividades.value = datos.otrasActividades ?? []
    if (datos.establecimiento) {
      establecimiento.value = {
        ...establecimientoPorDefecto(),
        ...datos.establecimiento,
      }
    }
  }

  /** Reemplaza el establecimiento (tras guardarlo en la API). */
  function setEstablecimiento(datos: Establecimiento) {
    establecimiento.value = datos
  }

  /** Guarda el reporte mensual consultado. */
  function setReporteMes(datos: ReporteMes) {
    reporteMes.value = datos
  }

  /** Reemplaza la lista de servicios (tras un CRUD en el catálogo). */
  function setServicios(nuevos: Servicio[]) {
    servicios.value = nuevos
  }

  /** Reemplaza el catálogo de otras actividades (tras un CRUD). */
  function setOtrasActividades(nuevas: string[]) {
    otrasActividades.value = nuevas
  }

  /** Limpia el estado (por ejemplo al cerrar sesión). */
  function limpiar() {
    correo.value = ''
    servicios.value = []
    otrasActividades.value = []
    reporteMes.value = null
    establecimiento.value = establecimientoPorDefecto()
    localStorage.removeItem(KV_CORREO)
  }

  return {
    correo,
    servicios,
    otrasActividades,
    reporteMes,
    establecimiento,
    setDatos,
    cargarDatos,
    setReporteMes,
    setServicios,
    setOtrasActividades,
    setEstablecimiento,
    limpiar,
  }
})
