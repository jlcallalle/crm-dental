<script setup lang="ts">
defineEmits<{ navigate: [] }>()
const patientsOpen = ref(true)
const agendaOpen = ref(true)
</script>

<template>
  <aside class="vertical-menu" aria-label="Navegación principal">
    <nav id="sidebar-menu" class="h-100">
      <ul id="side-menu" class="metismenu list-unstyled">
        <li class="menu-title">Menú principal</li>
        <li><NuxtLink to="/" class="waves-effect" aria-label="Dashboard" @click="$emit('navigate')"><i class="bx bx-home-circle" aria-hidden="true" /><span>Dashboard</span></NuxtLink></li>
        <li :class="{ 'mm-active': patientsOpen }">
          <a href="#patients-menu" role="button" class="has-arrow sidebar-toggle-link" :aria-expanded="patientsOpen" aria-controls="patients-menu" aria-label="Pacientes" @click.prevent="patientsOpen = !patientsOpen" @keydown.space.prevent="patientsOpen = !patientsOpen"><i class="bx bx-user" aria-hidden="true" /><span>Pacientes</span></a>
          <ul id="patients-menu" class="sub-menu sidebar-submenu" :class="{ 'sidebar-submenu-open': patientsOpen }">
            <li><NuxtLink to="/?panel=patients" aria-label="Listado de pacientes" @click="$emit('navigate')"><i class="bx bx-list-ul sidebar-submenu-icon" aria-hidden="true" /><span>Listado de pacientes</span></NuxtLink></li>
            <li><NuxtLink to="/?panel=patient" aria-label="Nuevo paciente" @click="$emit('navigate')"><i class="bx bx-user-plus sidebar-submenu-icon" aria-hidden="true" /><span>Nuevo paciente</span></NuxtLink></li>
          </ul>
        </li>
        <li :class="{ 'mm-active': agendaOpen }">
          <a href="#agenda-menu" role="button" class="has-arrow sidebar-toggle-link" :aria-expanded="agendaOpen" aria-controls="agenda-menu" aria-label="Agenda" @click.prevent="agendaOpen = !agendaOpen" @keydown.space.prevent="agendaOpen = !agendaOpen"><i class="bx bx-calendar" aria-hidden="true" /><span>Agenda</span></a>
          <ul id="agenda-menu" class="sub-menu sidebar-submenu" :class="{ 'sidebar-submenu-open': agendaOpen }">
            <li><NuxtLink to="/#agenda" aria-label="Agenda del día" @click="$emit('navigate')"><i class="bx bx-calendar sidebar-submenu-icon" aria-hidden="true" /><span>Agenda del día</span></NuxtLink></li>
            <li><NuxtLink to="/#attendance" aria-label="Listado de citas" @click="$emit('navigate')"><i class="bx bx-list-check sidebar-submenu-icon" aria-hidden="true" /><span>Listado de citas</span></NuxtLink></li>
            <li><NuxtLink to="/?panel=appointment" aria-label="Nueva cita" @click="$emit('navigate')"><i class="bx bx-calendar-plus sidebar-submenu-icon" aria-hidden="true" /><span>Nueva cita</span></NuxtLink></li>
          </ul>
        </li>
      </ul>
      <div class="sidebar-caption"><i class="mdi mdi-tooth-outline" aria-hidden="true" /><span>Todo para cuidar<br />más sonrisas.</span></div>
    </nav>
  </aside>
</template>
