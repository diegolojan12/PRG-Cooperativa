# Cómo editar los diagramas

- **Para cambiar un diagrama:** abre `entregables/SUMA-Diagramas_Actualizados_2026-12-18.eapx` en Enterprise Architect y edítalo ahí. No necesitas nada de esta carpeta.
- **El `.eapx` no se puede fusionar en Git.** Que lo edite una sola persona a la vez: avisa, haz `pull`, edita y sube.
- **`sh todo.sh` rehace el modelo desde cero** con los Excel, las specs y el código, y borra lo editado a mano. Se detiene si detecta cambios manuales.
- `sh todo.sh` necesita Git Bash, Node.js, Python con `openpyxl` y Windows. Lee también `entregables/tmp/uml` y `entregables/tmp/uml-2026-12-07`.
- Las imágenes se exportan una sola vez, al cerrar el proyecto.
