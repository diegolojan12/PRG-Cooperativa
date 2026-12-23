/** Ejecuta la validación después de confirmar la transacción que la originó; una falla no tumba la petición. */
export const despues = async (tarea) => {
  try {
    return await tarea();
  } catch (error) {
    console.error('Validación automática:', error instanceof Error ? error.message : error);
    return null;
  }
};
