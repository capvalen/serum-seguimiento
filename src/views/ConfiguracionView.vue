<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  IconSettings,
  IconPlus,
  IconPencil,
  IconTrash,
  IconAlertTriangle,
  IconCalendar,
  IconBuildingHospital,
  IconNetwork,
  IconSitemap,
  IconCertificate,
  IconUser,
  IconBriefcase,
  IconId,
  IconMapPin,
  IconCalendarEvent,
  IconShieldCheck,
  IconDeviceFloppy,
  IconStethoscope,
  IconCheck,
  IconRefresh,
  IconClipboardList,
} from '@tabler/icons-vue'
import {
  useUsuarioStore,
  type Servicio,
  type Establecimiento,
} from '@/stores/usuario'
import { useToastStore } from '@/stores/toast'
import ModalServicio from '@/components/ModalServicio.vue'
import ModalActividad from '@/components/ModalActividad.vue'
import pkg from '../../package.json'

const version = pkg.version

const usuario = useUsuarioStore()
const toast = useToastStore()

/** Pestaña activa. */
const pestana = ref<'establecimiento' | 'servicios' | 'actividades'>('establecimiento')

/** null = modal cerrado; { servicio } = modal de edición. */
const modal = ref<{ servicio?: Servicio } | null>(null)

/** Servicio pendiente de confirmar eliminación. */
const porEliminar = ref<Servicio | null>(null)
const eliminando = ref(false)
const refrescando = ref(false)
const cambiandoTipo = ref<string | null>(null)

/** Modal de otra actividad (null = cerrado; {} = crear; { actividad } = editar). */
const modalActividad = ref<{ actividad?: string } | null>(null)

/** Actividad pendiente de confirmar eliminación. */
const porEliminarActividad = ref<string | null>(null)
const eliminandoActividad = ref(false)

/** Servicios ordenados alfabéticamente. */
const lista = computed(() =>
  [...usuario.servicios].sort((a, b) => a.servicio.localeCompare(b.servicio)),
)

/** Otras actividades ordenadas alfabéticamente. */
const listaActividades = computed(() =>
  [...usuario.otrasActividades].sort((a, b) => a.localeCompare(b)),
)

/** Primera letra en mayúscula y el resto tal como se ingresó. */
function capitalizar(texto: string) {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

function abrirCrear() {
  modal.value = {}
}

function abrirEditar(servicio: Servicio) {
  modal.value = { servicio }
}

async function eliminar() {
  if (!porEliminar.value) return

  eliminando.value = true
  try {
    const res = await fetch(
      `/api/servicios/${encodeURIComponent(usuario.correo)}`,
      {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ servicio: porEliminar.value.servicio }),
      },
    )
    const datos = (await res.json()) as { servicios?: Servicio[]; error?: string }
    if (!res.ok) throw new Error(datos.error ?? `HTTP ${res.status}`)

    usuario.setServicios(datos.servicios ?? [])
    toast.mostrar('Servicio eliminado')
  } catch (error) {
    console.error('Error al eliminar el servicio:', error)
    toast.mostrar('No se pudo eliminar', 'error')
  } finally {
    eliminando.value = false
    porEliminar.value = null
  }
}

async function refrescarServicios() {
  refrescando.value = true
  try {
    const res = await fetch(
      `/api/servicios/${encodeURIComponent(usuario.correo)}/refrescar`,
      { method: 'POST' },
    )
    const datos = (await res.json()) as { servicios?: Servicio[]; error?: string }
    if (!res.ok) throw new Error(datos.error ?? `HTTP ${res.status}`)

    usuario.setServicios(datos.servicios ?? [])
    toast.mostrar('Servicios actualizados')
  } catch (error) {
    console.error('Error al refrescar los servicios:', error)
    toast.mostrar('No se pudo refrescar', 'error')
  } finally {
    refrescando.value = false
  }
}

async function cambiarTipo(s: Servicio, nuevoTipo: 'int' | 'ext') {
  if (s.tipo === nuevoTipo) return

  cambiandoTipo.value = s.servicio
  try {
    const res = await fetch(
      `/api/servicios/${encodeURIComponent(usuario.correo)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          servicioOriginal: s.servicio,
          servicio: s.servicio,
          abreviatura: s.abreviatura,
          tipo: nuevoTipo,
        }),
      },
    )
    const datos = (await res.json()) as { servicios?: Servicio[]; error?: string }
    if (!res.ok) throw new Error(datos.error ?? `HTTP ${res.status}`)

    usuario.setServicios(datos.servicios ?? [])
  } catch (error) {
    console.error('Error al cambiar el tipo del servicio:', error)
    toast.mostrar('No se pudo actualizar el tipo', 'error')
  } finally {
    cambiandoTipo.value = null
  }
}

/* --------------------------- Otras actividades --------------------------- */

function abrirCrearActividad() {
  modalActividad.value = {}
}

function abrirEditarActividad(actividad: string) {
  modalActividad.value = { actividad }
}

async function eliminarActividad() {
  if (!porEliminarActividad.value) return

  eliminandoActividad.value = true
  try {
    const res = await fetch(
      `/api/otras-actividades/${encodeURIComponent(usuario.correo)}`,
      {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actividad: porEliminarActividad.value }),
      },
    )
    const datos = (await res.json()) as {
      otrasActividades?: string[]
      error?: string
    }
    if (!res.ok) throw new Error(datos.error ?? `HTTP ${res.status}`)

    usuario.setOtrasActividades(datos.otrasActividades ?? [])
    toast.mostrar('Actividad eliminada')
  } catch (error) {
    console.error('Error al eliminar la actividad:', error)
    toast.mostrar('No se pudo eliminar', 'error')
  } finally {
    eliminandoActividad.value = false
    porEliminarActividad.value = null
  }
}

/* ------------------------------ Establecimiento ----------------------------- */

/** Copia editable del establecimiento (se guarda al pulsar el botón). */
const form = ref<Establecimiento>({ ...usuario.establecimiento })
const guardandoEst = ref(false)

onMounted(async () => {
  await usuario.cargarDatos()
  form.value = { ...usuario.establecimiento }
})

async function guardarEstablecimiento() {
  guardandoEst.value = true
  try {
    const res = await fetch(
      `/api/establecimiento/${encodeURIComponent(usuario.correo)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form.value),
      },
    )
    const datos = (await res.json()) as {
      establecimiento?: Establecimiento
      error?: string
    }
    if (!res.ok) throw new Error(datos.error ?? `HTTP ${res.status}`)

    if (datos.establecimiento) {
      usuario.setEstablecimiento(datos.establecimiento)
      form.value = { ...datos.establecimiento }
    }
    toast.mostrar('Establecimiento guardado')
  } catch (error) {
    console.error('Error al guardar el establecimiento:', error)
    toast.mostrar('No se pudo guardar', 'error')
  } finally {
    guardandoEst.value = false
  }
}
</script>

<template>
  <main class="pagina">
    <div class="med-card">
      <header class="cabecera">
        <IconSettings :size="34" class="logo" stroke-width="1.5" />
        <div>
          <h1>Configuraciones</h1>
          <p v-if="usuario.correo" class="correo">{{ usuario.correo }} · v. {{ version }}</p>
        </div>
      </header>

      <div class="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          :aria-selected="pestana === 'establecimiento'"
          :class="{ activo: pestana === 'establecimiento' }"
          @click="pestana = 'establecimiento'"
        >
          <IconBuildingHospital :size="18" stroke-width="1.5" />
          <span>Establecimiento</span>
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="pestana === 'servicios'"
          :class="{ activo: pestana === 'servicios' }"
          @click="pestana = 'servicios'"
        >
          <IconStethoscope :size="18" stroke-width="1.5" />
          <span>Servicios</span>
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="pestana === 'actividades'"
          :class="{ activo: pestana === 'actividades' }"
          @click="pestana = 'actividades'"
        >
          <IconClipboardList :size="18" stroke-width="1.5" />
          <span>Otras actividades</span>
        </button>
      </div>

      <!-- ---------------------------- Establecimiento --------------------------- -->
      <template v-if="pestana === 'establecimiento'">
        <label class="campo">
          <IconCalendar :size="18" stroke-width="1.5" />
          <input v-model="form.anio" type="text" placeholder="Año" />
        </label>

        <label class="campo">
          <IconNetwork :size="18" stroke-width="1.5" />
          <input v-model="form.redSalud" type="text" placeholder="Red de salud" />
        </label>

        <label class="campo">
          <IconSitemap :size="18" stroke-width="1.5" />
          <input v-model="form.microRed" type="text" placeholder="Micro red" />
        </label>

        <label class="campo">
          <IconBuildingHospital :size="18" stroke-width="1.5" />
          <input
            v-model="form.centroSalud"
            type="text"
            placeholder="Puesto / Centro de salud"
          />
        </label>

        <label class="campo">
          <IconCertificate :size="18" stroke-width="1.5" />
          <input
            v-model="form.procesoSerum"
            type="text"
            placeholder="Proceso de SERUMS"
          />
        </label>

        <label class="campo">
          <IconUser :size="18" stroke-width="1.5" />
          <input
            v-model="form.apellidosNombres"
            type="text"
            placeholder="Apellidos y nombres"
          />
        </label>

        <label class="campo">
          <IconBriefcase :size="18" stroke-width="1.5" />
          <input v-model="form.profesion" type="text" placeholder="Profesión" />
        </label>

        <label class="campo">
          <IconId :size="18" stroke-width="1.5" />
          <input v-model="form.dni" type="text" placeholder="DNI" />
        </label>

        <label class="campo">
          <IconMapPin :size="18" stroke-width="1.5" />
          <input v-model="form.region" type="text" placeholder="Región" />
        </label>

        <label class="campo">
          <IconCalendarEvent :size="18" stroke-width="1.5" />
          <input
            v-model="form.fechaInicio"
            type="text"
            placeholder="Fecha de inicio"
          />
        </label>

        <div class="campo-tipo">
          <span class="campo-etiqueta">
            <IconShieldCheck :size="18" stroke-width="1.5" />
            Tipo Serum
          </span>
          <div class="switch" role="tablist">
            <button
              type="button"
              role="tab"
              :aria-selected="form.tipoSerum === 'remunerada'"
              :class="{ activo: form.tipoSerum === 'remunerada' }"
              @click="form.tipoSerum = 'remunerada'"
            >
              <IconCheck
                v-if="form.tipoSerum === 'remunerada'"
                :size="16"
                stroke-width="2"
              />
              Remunerada
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="form.tipoSerum === 'equivalente'"
              :class="{ activo: form.tipoSerum === 'equivalente' }"
              @click="form.tipoSerum = 'equivalente'"
            >
              <IconCheck
                v-if="form.tipoSerum === 'equivalente'"
                :size="16"
                stroke-width="2"
              />
              Equivalente
            </button>
          </div>
        </div>

        <button
          type="button"
          class="btn-guardar"
          :disabled="guardandoEst"
          @click="guardarEstablecimiento"
        >
          <IconDeviceFloppy :size="18" stroke-width="1.5" />
          {{ guardandoEst ? 'Guardando...' : 'Guardar establecimiento' }}
        </button>
      </template>

      <!-- ------------------------------- Servicios ------------------------------ -->
      <template v-else-if="pestana === 'servicios'">
        <div class="seccion-head">
          <p class="subtitulo">Servicios</p>
          <div class="seccion-acciones">
            <button
              type="button"
              class="btn-refrescar secundario"
              :disabled="refrescando"
              @click="refrescarServicios"
            >
              <IconRefresh :size="17" stroke-width="1.5" />
              {{ refrescando ? 'Refrescando...' : 'Refrescar' }}
            </button>
            <button type="button" class="btn-agregar" @click="abrirCrear">
              <IconPlus :size="18" stroke-width="1.5" />
              Agregar
            </button>
          </div>
        </div>

        <ul v-if="lista.length" class="lista">
          <li v-for="s in lista" :key="s.servicio">
            <div class="info">
              <span class="nombre">{{ capitalizar(s.servicio) }}</span>
              <span v-if="s.abreviatura" class="abrev">{{
                s.abreviatura.toUpperCase()
              }}</span>
              <div class="tipo-switch" role="group" :aria-label="`Tipo de ${s.servicio}`">
                <button
                  type="button"
                  :class="{ activo: s.tipo === 'int' }"
                  :disabled="cambiandoTipo === s.servicio"
                  @click="cambiarTipo(s, 'int')"
                >
                  Intramural
                </button>
                <button
                  type="button"
                  :class="{ activo: s.tipo === 'ext' }"
                  :disabled="cambiandoTipo === s.servicio"
                  @click="cambiarTipo(s, 'ext')"
                >
                  Extramural
                </button>
              </div>
            </div>
            <div class="ops">
              <button type="button" class="op" title="Editar" @click="abrirEditar(s)">
                <IconPencil :size="18" stroke-width="1.5" />
              </button>
              <button
                type="button"
                class="op peligro"
                title="Eliminar"
                @click="porEliminar = s"
              >
                <IconTrash :size="18" stroke-width="1.5" />
              </button>
            </div>
          </li>
        </ul>

        <p v-else class="vacio">Aún no hay servicios registrados.</p>
      </template>

      <!-- --------------------------- Otras actividades --------------------------- -->
      <template v-else>
        <div class="seccion-head">
          <p class="subtitulo">Otras actividades</p>
          <button type="button" class="btn-agregar" @click="abrirCrearActividad">
            <IconPlus :size="18" stroke-width="1.5" />
            Agregar
          </button>
        </div>

        <ul v-if="listaActividades.length" class="lista">
          <li v-for="a in listaActividades" :key="a">
            <div class="info">
              <span class="nombre">{{ capitalizar(a) }}</span>
            </div>
            <div class="ops">
              <button
                type="button"
                class="op"
                title="Editar"
                @click="abrirEditarActividad(a)"
              >
                <IconPencil :size="18" stroke-width="1.5" />
              </button>
              <button
                type="button"
                class="op peligro"
                title="Eliminar"
                @click="porEliminarActividad = a"
              >
                <IconTrash :size="18" stroke-width="1.5" />
              </button>
            </div>
          </li>
        </ul>

        <p v-else class="vacio">Aún no hay otras actividades registradas.</p>
      </template>
    </div>

    <ModalServicio
      v-if="modal"
      :servicio="modal.servicio"
      @cerrado="modal = null"
    />

    <ModalActividad
      v-if="modalActividad"
      :actividad="modalActividad.actividad"
      @cerrado="modalActividad = null"
    />

    <!-- Confirmación de eliminación -->
    <div v-if="porEliminar" class="overlay" @click.self="porEliminar = null">
      <div class="confirmar med-card" role="alertdialog" aria-modal="true">
        <IconAlertTriangle :size="34" class="aviso" stroke-width="1.5" />
        <h2>Eliminar servicio</h2>
        <p>
          ¿Seguro que quieres eliminar
          <strong>{{ capitalizar(porEliminar.servicio) }}</strong>?
        </p>
        <p class="nota">Las atenciones ya registradas no se borrarán.</p>

        <div class="acciones">
          <button type="button" class="secundario" @click="porEliminar = null">
            Cancelar
          </button>
          <button type="button" class="eliminar" :disabled="eliminando" @click="eliminar">
            <IconTrash :size="18" stroke-width="1.5" />
            {{ eliminando ? 'Eliminando...' : 'Eliminar' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Confirmación de eliminación de actividad -->
    <div
      v-if="porEliminarActividad"
      class="overlay"
      @click.self="porEliminarActividad = null"
    >
      <div class="confirmar med-card" role="alertdialog" aria-modal="true">
        <IconAlertTriangle :size="34" class="aviso" stroke-width="1.5" />
        <h2>Eliminar actividad</h2>
        <p>
          ¿Seguro que quieres eliminar
          <strong>{{ capitalizar(porEliminarActividad) }}</strong>?
        </p>
        <p class="nota">Los días ya registrados no se borrarán.</p>

        <div class="acciones">
          <button
            type="button"
            class="secundario"
            @click="porEliminarActividad = null"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="eliminar"
            :disabled="eliminandoActividad"
            @click="eliminarActividad"
          >
            <IconTrash :size="18" stroke-width="1.5" />
            {{ eliminandoActividad ? 'Eliminando...' : 'Eliminar' }}
          </button>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.pagina {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 1rem;
  padding-bottom: calc(1rem + var(--menu-alto));
}

.med-card {
  width: 460px;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.cabecera {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.logo {
  flex-shrink: 0;
  color: var(--med-blue-600);
}

.cabecera h1 {
  margin: 0;
  font-size: 1.4rem;
  text-align: left;
}

.correo {
  margin: 0.1rem 0 0;
  color: var(--med-text-muted);
  font-size: 0.85rem;
  text-align: left;
}

.seccion-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

/* Pestañas (modelo tabs): Establecimiento | Servicios | Otras actividades */
.tabs {
  display: flex;
  gap: 0.25rem;
  width: 100%;
  min-width: 0;
  border-bottom: 2px solid var(--med-border);
}

.tabs button {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  /* Se monta sobre la línea inferior del contenedor. */
  margin-bottom: -2px;
  padding: 0.5rem 0.3rem;
  font-size: 0.78rem;
  line-height: 1.15;
  font-weight: 600;
  color: var(--med-text-muted);
  background: transparent;
  border: 1.5px solid transparent;
  border-bottom: 2px solid transparent;
  border-radius: var(--med-radius-sm) var(--med-radius-sm) 0 0;
  box-shadow: none;
  transition: color var(--med-transition), background var(--med-transition),
    border-color var(--med-transition);
}

.tabs button svg {
  flex-shrink: 0;
}

.tabs button span {
  min-width: 0;
  text-align: center;
  white-space: normal;
  overflow-wrap: anywhere;
}

.tabs button:hover:not(.activo) {
  transform: none;
  box-shadow: none;
  color: var(--med-blue-600);
  background: var(--med-blue-50);
}

.tabs button.activo {
  color: var(--med-blue-700);
  background: var(--med-surface);
  border-color: var(--med-border);
  /* "Rompe" la línea inferior para conectarse con el contenido. */
  border-bottom-color: var(--med-surface);
  /* Acento superior de la pestaña activa. */
  box-shadow: inset 0 3px 0 var(--med-blue-600);
}

.tabs button.activo:hover {
  transform: none;
  box-shadow: inset 0 3px 0 var(--med-blue-600);
}

.subtitulo {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--med-text-muted);
}

.btn-agregar,
.btn-refrescar {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.8rem;
  font-size: 0.85rem;
}

.seccion-acciones {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.tipo-switch {
  display: inline-flex;
  align-self: flex-start;
  margin-top: 0.35rem;
  padding: 0.15rem;
  gap: 0.15rem;
  background: var(--med-blue-100);
  border: 1px solid var(--med-border);
  border-radius: var(--med-radius-sm);
}

.tipo-switch button {
  padding: 0.2rem 0.55rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--med-blue-700);
  background: transparent;
  box-shadow: none;
  border-radius: calc(var(--med-radius-sm) - 3px);
}

.tipo-switch button:hover:not(.activo):not(:disabled) {
  transform: none;
  box-shadow: none;
  background: rgba(255, 255, 255, 0.6);
}

.tipo-switch button.activo {
  background: var(--med-surface);
  box-shadow: var(--med-shadow);
}

.tipo-switch button.activo:hover {
  transform: none;
}

/* Campo con icono + input dentro de un borde (igual que en los modales). */
.campo {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0 0.75rem;
  color: var(--med-text-muted);
  background: var(--med-surface);
  border: 1.5px solid var(--med-border);
  border-radius: var(--med-radius-sm);
  transition: border-color var(--med-transition), box-shadow var(--med-transition);
}

.campo:focus-within {
  border-color: var(--med-blue-500);
  box-shadow: 0 0 0 4px rgba(30, 136, 229, 0.15);
}

.campo > svg {
  flex-shrink: 0;
}

.campo input {
  border: none;
  padding-left: 0;
  background: transparent;
}

.campo input:focus {
  box-shadow: none;
}

.campo-tipo {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.campo-etiqueta {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--med-text-muted);
}

.switch {
  display: flex;
  width: 100%;
  padding: 0.25rem;
  gap: 0.25rem;
  background: var(--med-blue-100);
  border: 1px solid var(--med-border);
  border-radius: var(--med-radius-sm);
}

.switch button {
  flex: 1;
  padding: 0.5rem 0.75rem;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--med-blue-700);
  background: transparent;
  box-shadow: none;
  border-radius: calc(var(--med-radius-sm) - 3px);
}

.switch button:hover:not(.activo) {
  transform: none;
  box-shadow: none;
  background: rgba(255, 255, 255, 0.6);
}

.switch button.activo {
  background: var(--med-surface);
  box-shadow: var(--med-shadow);
}

.switch button.activo:hover {
  transform: none;
}

.btn-guardar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  width: 100%;
}

.lista {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.lista li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.6rem 0.25rem;
  border-bottom: 1px solid var(--med-border);
}

.lista li:last-child {
  border-bottom: none;
}

.info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.nombre {
  text-align: left;
  font-weight: 600;
}

.abrev {
  font-size: 0.78rem;
  color: var(--med-text-muted);
  text-align: left;
}

.ops {
  display: flex;
  gap: 0.35rem;
  flex-shrink: 0;
}

.op {
  padding: 0.4rem;
  background: transparent;
  color: var(--med-blue-700);
  border: 1.5px solid var(--med-border);
  display: flex;
}

.op:hover {
  transform: none;
  background: var(--med-blue-50);
  box-shadow: none;
}

.op.peligro {
  color: var(--med-error);
  border-color: #f2c4c4;
}

.op.peligro:hover {
  background: #fdecec;
}

.vacio {
  margin: 0;
  padding: 1rem 0;
  color: var(--med-text-muted);
  text-align: center;
}

.overlay {
  position: fixed;
  inset: 0;
  z-index: 1600;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(10, 42, 74, 0.45);
}

.confirmar {
  width: 380px;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  text-align: center;
}

.aviso {
  color: var(--med-error);
}

.confirmar h2 {
  margin: 0;
  font-size: 1.2rem;
}

.confirmar p {
  margin: 0;
}

.nota {
  font-size: 0.8rem;
  color: var(--med-text-muted);
}

.acciones {
  display: flex;
  justify-content: center;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.acciones button {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.secundario {
  background: transparent;
  color: var(--med-blue-700);
  border: 1.5px solid var(--med-border);
}

.secundario:hover:not(:disabled) {
  background: var(--med-blue-50);
  box-shadow: none;
}

.eliminar {
  background: var(--med-error);
}
</style>
