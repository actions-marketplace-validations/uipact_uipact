<template><main class="surface"><h1>Projects</h1><p class="muted">Open tasks: {{ tasks }} · Updated {{ updatedAt }} · Source: task service</p></main></template>
<script setup lang="ts">defineProps<{tasks:number;updatedAt:string}>()</script>
<style scoped>.surface{background:var(--color-surface);color:var(--color-text-primary)}.muted{color:var(--color-text-secondary)}</style>
