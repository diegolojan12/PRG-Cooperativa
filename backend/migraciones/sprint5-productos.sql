-- «Ahorro Socio» (2026-12-20): lo que hace socio son los certificados de aportación, no la cuenta.
-- Solo cambia el texto original de la semilla; si la administración ya lo editó, se respeta.
UPDATE "ProductoCooperativa"
   SET resumen = 'La cuenta de ahorro de quien es socio: con tus certificados de aportación eres dueño de una parte de la Cooperativa.',
       condiciones = 'Apertura en agencia con tu cédula, tus certificados de aportación y un depósito inicial.'
 WHERE clave = 'ahorro-socio'
   AND resumen = 'Tu cuenta de ahorro en la Cooperativa, con la que eres socio y accedes a todos los servicios.';
