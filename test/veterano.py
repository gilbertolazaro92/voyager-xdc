"""Perfil sin ranuras que ya eligió español en una edición anterior.
Se aplica antes del arranque, no llama a goToTitle y nunca sobreescribe un idioma existente.
"""
VETERAN = "try { if (localStorage.getItem('voyager-language') === null) localStorage.setItem('voyager-language','es'); } catch {} ;"
