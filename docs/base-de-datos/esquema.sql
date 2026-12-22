--
-- PostgreSQL database dump
--


-- Dumped from database version 18.4
-- Dumped by pg_dump version 18.4

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: avisar_notificacion(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.avisar_notificacion() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  PERFORM pg_notify('suma_notificaciones', TG_TABLE_SCHEMA || ':' || NEW."usuarioId");
  RETURN NULL;
END $$;


--
-- Name: bitacora_inmutable(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.bitacora_inmutable() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN RAISE EXCEPTION 'La bitácora es inmutable'; END; $$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: AceptacionTerminos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AceptacionTerminos" (
    "usuarioId" integer NOT NULL,
    version text NOT NULL,
    fecha text NOT NULL
);


--
-- Name: Actividad; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Actividad" (
    id integer NOT NULL,
    "usuarioId" integer,
    actor text NOT NULL,
    accion text NOT NULL,
    detalle text NOT NULL,
    fecha text NOT NULL,
    ip text,
    "objetivoId" integer,
    datos text
);


--
-- Name: Actividad_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Actividad_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Actividad_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Actividad_id_seq" OWNED BY public."Actividad".id;


--
-- Name: Archivo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Archivo" (
    id integer NOT NULL,
    nombre text NOT NULL,
    tipo text NOT NULL,
    tamano integer NOT NULL,
    clave text NOT NULL,
    "creadoPor" integer,
    "creadoEn" text NOT NULL,
    CONSTRAINT "Archivo_tamano_check" CHECK (((tamano >= 1) AND (tamano <= 52428800)))
);


--
-- Name: Archivo_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Archivo_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Archivo_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Archivo_id_seq" OWNED BY public."Archivo".id;


--
-- Name: AvisoPrivacidad; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AvisoPrivacidad" (
    version text NOT NULL,
    terminos text NOT NULL,
    privacidad text NOT NULL,
    vigente boolean DEFAULT false NOT NULL,
    "publicadoEn" text,
    "publicadoPor" integer
);


--
-- Name: CambioCorreo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CambioCorreo" (
    "usuarioId" integer NOT NULL,
    correo text NOT NULL,
    "correoIndice" text,
    huella text NOT NULL,
    vence text NOT NULL,
    intentos integer DEFAULT 0 NOT NULL
);


--
-- Name: Campania; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Campania" (
    id integer NOT NULL,
    titulo text NOT NULL,
    descripcion text DEFAULT ''::text NOT NULL,
    inicio text NOT NULL,
    fin text NOT NULL,
    provincias text NOT NULL,
    "puntosSocio" integer NOT NULL,
    "puntosReferido" integer NOT NULL,
    estado text DEFAULT 'BORRADOR'::text NOT NULL,
    "creadoPor" integer,
    "creadoEn" text NOT NULL,
    "actualizadoEn" text NOT NULL,
    "activadaEn" text,
    "finalizadaEn" text,
    CONSTRAINT "Campania_check" CHECK ((fin > inicio)),
    CONSTRAINT "Campania_estado_check" CHECK ((estado = ANY (ARRAY['BORRADOR'::text, 'ACTIVA'::text, 'PAUSADA'::text, 'FINALIZADA'::text]))),
    CONSTRAINT "Campania_puntosReferido_check" CHECK ((("puntosReferido" >= 1) AND ("puntosReferido" <= 10000))),
    CONSTRAINT "Campania_puntosSocio_check" CHECK ((("puntosSocio" >= 1) AND ("puntosSocio" <= 10000)))
);


--
-- Name: Campania_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Campania_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Campania_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Campania_id_seq" OWNED BY public."Campania".id;


--
-- Name: Canje; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Canje" (
    id integer NOT NULL,
    codigo text NOT NULL,
    "usuarioId" integer NOT NULL,
    "premioId" integer NOT NULL,
    premio text NOT NULL,
    costo integer NOT NULL,
    estado text DEFAULT 'PENDIENTE'::text NOT NULL,
    "creadoEn" text NOT NULL,
    "actualizadoEn" text NOT NULL,
    CONSTRAINT "Canje_costo_check" CHECK ((costo > 0)),
    CONSTRAINT "Canje_estado_check" CHECK ((estado = ANY (ARRAY['PENDIENTE'::text, 'LISTO'::text, 'ENTREGADO'::text])))
);


--
-- Name: Canje_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Canje_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Canje_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Canje_id_seq" OWNED BY public."Canje".id;


--
-- Name: Capacitacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Capacitacion" (
    id integer NOT NULL,
    titulo text NOT NULL,
    descripcion text DEFAULT ''::text NOT NULL,
    tema text NOT NULL,
    "duracionMin" integer DEFAULT 30 NOT NULL,
    estado text DEFAULT 'BORRADOR'::text NOT NULL,
    "puntajeMinimo" integer DEFAULT 70 NOT NULL,
    aleatorio boolean DEFAULT false NOT NULL,
    "mostrarRespuestas" boolean DEFAULT true NOT NULL,
    "creadoPor" integer,
    "creadoEn" text NOT NULL,
    "actualizadoEn" text NOT NULL,
    "publicadaEn" text,
    portada text,
    nivel text DEFAULT 'Básico'::text NOT NULL,
    aprendizajes text DEFAULT '[]'::text NOT NULL,
    requisitos text DEFAULT '[]'::text NOT NULL,
    "generadoIA" boolean DEFAULT false NOT NULL,
    CONSTRAINT "Capacitacion_estado_check" CHECK ((estado = ANY (ARRAY['BORRADOR'::text, 'PUBLICADA'::text, 'INACTIVA'::text]))),
    CONSTRAINT "Capacitacion_puntajeMinimo_check" CHECK ((("puntajeMinimo" >= 50) AND ("puntajeMinimo" <= 100)))
);


--
-- Name: Capacitacion_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Capacitacion_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Capacitacion_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Capacitacion_id_seq" OWNED BY public."Capacitacion".id;


--
-- Name: CargaInstitucional; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CargaInstitucional" (
    id integer NOT NULL,
    referencia text NOT NULL,
    "fechaCorte" text NOT NULL,
    "cargadoEn" text NOT NULL,
    registros integer NOT NULL
);


--
-- Name: CargaInstitucional_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."CargaInstitucional_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: CargaInstitucional_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."CargaInstitucional_id_seq" OWNED BY public."CargaInstitucional".id;


--
-- Name: Certificado; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Certificado" (
    codigo text NOT NULL,
    "usuarioId" integer NOT NULL,
    "capacitacionId" integer NOT NULL,
    puntaje integer NOT NULL,
    fecha text NOT NULL
);


--
-- Name: Comentario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Comentario" (
    id integer NOT NULL,
    "publicacionId" integer NOT NULL,
    "autorId" integer NOT NULL,
    texto text NOT NULL,
    estado text DEFAULT 'ACTIVA'::text NOT NULL,
    "creadoEn" text NOT NULL,
    CONSTRAINT "Comentario_estado_check" CHECK ((estado = ANY (ARRAY['ACTIVA'::text, 'OCULTA'::text, 'ELIMINADA'::text])))
);


--
-- Name: Comentario_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Comentario_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Comentario_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Comentario_id_seq" OWNED BY public."Comentario".id;


--
-- Name: Configuracion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Configuracion" (
    clave text NOT NULL,
    valor text NOT NULL
);


--
-- Name: ConfirmacionCorreo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."ConfirmacionCorreo" (
    "usuarioId" integer NOT NULL,
    token text NOT NULL,
    "tokenExpira" text NOT NULL,
    huella text NOT NULL,
    vence text NOT NULL,
    intentos integer DEFAULT 0 NOT NULL,
    reenvios text DEFAULT '[]'::text NOT NULL
);


--
-- Name: Convenio; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Convenio" (
    id integer NOT NULL,
    marca text NOT NULL,
    logo text,
    fondo text,
    categoria text NOT NULL,
    beneficio text NOT NULL,
    ciudad text NOT NULL,
    vigente boolean DEFAULT false NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    orden integer NOT NULL
);


--
-- Name: Convenio_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Convenio_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Convenio_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Convenio_id_seq" OWNED BY public."Convenio".id;


--
-- Name: CorreoPendiente; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."CorreoPendiente" (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    destinatario text,
    asunto text NOT NULL,
    cuerpo text,
    vence timestamp with time zone,
    "vigenciaTipo" text,
    "vigenciaClave" text,
    estado text DEFAULT 'PENDIENTE'::text NOT NULL,
    intentos integer DEFAULT 0 NOT NULL,
    causa text,
    "mensajeId" text,
    "creadoEn" timestamp with time zone DEFAULT now() NOT NULL,
    "terminadoEn" timestamp with time zone,
    CONSTRAINT "CorreoPendiente_check" CHECK ((("vigenciaTipo" IS NULL) = ("vigenciaClave" IS NULL))),
    CONSTRAINT "CorreoPendiente_estado_check" CHECK ((estado = ANY (ARRAY['PENDIENTE'::text, 'ENCOLADO'::text, 'ENVIADO'::text, 'VENCIDO'::text, 'FALLIDO'::text]))),
    CONSTRAINT "CorreoPendiente_vigenciaTipo_check" CHECK (("vigenciaTipo" = ANY (ARRAY['DOS_FACTOR'::text, 'CONFIRMACION'::text, 'CAMBIO_CORREO'::text, 'RECUPERACION'::text])))
);


--
-- Name: DosFactor; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."DosFactor" (
    id text NOT NULL,
    "usuarioId" integer NOT NULL,
    codigo text NOT NULL,
    expira text NOT NULL,
    intentos integer DEFAULT 0 NOT NULL
);


--
-- Name: FuenteIA; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."FuenteIA" (
    id integer NOT NULL,
    nombre text NOT NULL,
    texto text NOT NULL,
    "creadoPor" integer NOT NULL,
    "creadoEn" text NOT NULL
);


--
-- Name: FuenteIA_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."FuenteIA_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: FuenteIA_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."FuenteIA_id_seq" OWNED BY public."FuenteIA".id;


--
-- Name: InscripcionCapacitacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."InscripcionCapacitacion" (
    "capacitacionId" integer NOT NULL,
    "usuarioId" integer NOT NULL,
    completadas text DEFAULT '[]'::text NOT NULL,
    "modulosAprobados" text DEFAULT '[]'::text NOT NULL,
    "creadoEn" text NOT NULL,
    "actualizadoEn" text NOT NULL
);


--
-- Name: InscripcionTaller; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."InscripcionTaller" (
    "tallerId" integer NOT NULL,
    "usuarioId" integer NOT NULL,
    estado text DEFAULT 'INSCRITO'::text NOT NULL,
    asistencia text,
    "creadoEn" text NOT NULL,
    CONSTRAINT "InscripcionTaller_asistencia_check" CHECK ((asistencia = ANY (ARRAY['ASISTIO'::text, 'NO_ASISTIO'::text]))),
    CONSTRAINT "InscripcionTaller_estado_check" CHECK ((estado = ANY (ARRAY['INSCRITO'::text, 'ANULADA'::text])))
);


--
-- Name: Insignia; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Insignia" (
    id integer NOT NULL,
    nombre text NOT NULL,
    descripcion text DEFAULT ''::text NOT NULL,
    icono text NOT NULL,
    "tipoLogro" text NOT NULL,
    meta integer NOT NULL,
    activa boolean DEFAULT true NOT NULL,
    "creadoEn" text NOT NULL,
    CONSTRAINT "Insignia_meta_check" CHECK ((meta >= 1))
);


--
-- Name: InsigniaUsuario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."InsigniaUsuario" (
    "insigniaId" integer NOT NULL,
    "usuarioId" integer NOT NULL,
    fecha text NOT NULL
);


--
-- Name: Insignia_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Insignia_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Insignia_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Insignia_id_seq" OWNED BY public."Insignia".id;


--
-- Name: IntentoCapacitacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."IntentoCapacitacion" (
    id integer NOT NULL,
    "capacitacionId" integer NOT NULL,
    "usuarioId" integer NOT NULL,
    respuestas text NOT NULL,
    puntaje integer NOT NULL,
    aprobado boolean NOT NULL,
    "temasRevisar" text DEFAULT '[]'::text NOT NULL,
    fecha text NOT NULL,
    "moduloId" integer
);


--
-- Name: IntentoCapacitacion_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."IntentoCapacitacion_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: IntentoCapacitacion_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."IntentoCapacitacion_id_seq" OWNED BY public."IntentoCapacitacion".id;


--
-- Name: Juego; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Juego" (
    id integer NOT NULL,
    tipo text NOT NULL,
    titulo text NOT NULL,
    descripcion text DEFAULT ''::text NOT NULL,
    tema text NOT NULL,
    contenido text NOT NULL,
    estado text DEFAULT 'BORRADOR'::text NOT NULL,
    "generadoIA" boolean DEFAULT false NOT NULL,
    "creadoPor" integer,
    "creadoEn" text NOT NULL,
    "actualizadoEn" text NOT NULL,
    "publicadoEn" text,
    CONSTRAINT "Juego_estado_check" CHECK ((estado = ANY (ARRAY['BORRADOR'::text, 'PUBLICADO'::text, 'INACTIVO'::text]))),
    CONSTRAINT "Juego_tipo_check" CHECK ((tipo = ANY (ARRAY['CLASIFICA'::text, 'PAREJAS'::text, 'SIMULADOR'::text])))
);


--
-- Name: Juego_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Juego_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Juego_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Juego_id_seq" OWNED BY public."Juego".id;


--
-- Name: MaterialCapacitacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."MaterialCapacitacion" (
    id integer NOT NULL,
    "capacitacionId" integer NOT NULL,
    tipo text NOT NULL,
    titulo text NOT NULL,
    url text,
    "archivoId" integer,
    contenido text,
    transcripcion text DEFAULT ''::text NOT NULL,
    orden integer NOT NULL,
    "moduloId" integer,
    minutos integer DEFAULT 5 NOT NULL
);


--
-- Name: MaterialCapacitacion_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."MaterialCapacitacion_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: MaterialCapacitacion_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."MaterialCapacitacion_id_seq" OWNED BY public."MaterialCapacitacion".id;


--
-- Name: MetaCanje; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."MetaCanje" (
    "usuarioId" integer NOT NULL,
    "premioId" integer NOT NULL,
    "creadoEn" text NOT NULL,
    "avisadaEn" text
);


--
-- Name: Modulo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Modulo" (
    clave text NOT NULL,
    etiqueta text NOT NULL,
    grupo text NOT NULL,
    icono text NOT NULL,
    orden integer NOT NULL,
    ambito text DEFAULT 'COMUN'::text NOT NULL,
    disponible boolean DEFAULT true NOT NULL
);


--
-- Name: ModuloCapacitacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."ModuloCapacitacion" (
    id integer NOT NULL,
    "capacitacionId" integer NOT NULL,
    titulo text NOT NULL,
    descripcion text DEFAULT ''::text NOT NULL,
    orden integer NOT NULL
);


--
-- Name: ModuloCapacitacion_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."ModuloCapacitacion_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ModuloCapacitacion_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."ModuloCapacitacion_id_seq" OWNED BY public."ModuloCapacitacion".id;


--
-- Name: MovimientoPuntos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."MovimientoPuntos" (
    "referidoId" integer,
    "usuarioId" integer NOT NULL,
    cantidad integer NOT NULL,
    fecha text NOT NULL,
    clave text NOT NULL,
    actividad text NOT NULL,
    detalle text,
    "campaniaId" integer,
    "temporadaId" integer,
    "cuentaLogro" boolean DEFAULT true NOT NULL,
    CONSTRAINT movimiento_cantidad CHECK (((cantidad >= 0) OR (actividad = ANY (ARRAY['AJUSTE'::text, 'CANJE'::text]))))
);


--
-- Name: Nivel; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Nivel" (
    id integer NOT NULL,
    nombre text NOT NULL,
    umbral integer NOT NULL,
    orden integer NOT NULL,
    CONSTRAINT "Nivel_umbral_check" CHECK ((umbral >= 0))
);


--
-- Name: Nivel_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Nivel_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Nivel_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Nivel_id_seq" OWNED BY public."Nivel".id;


--
-- Name: Notificacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Notificacion" (
    id integer NOT NULL,
    "usuarioId" integer NOT NULL,
    titulo text NOT NULL,
    mensaje text NOT NULL,
    leida boolean DEFAULT false NOT NULL,
    fecha text NOT NULL,
    clave text
);


--
-- Name: Notificacion_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Notificacion_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Notificacion_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Notificacion_id_seq" OWNED BY public."Notificacion".id;


--
-- Name: PartidaJuego; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PartidaJuego" (
    id integer NOT NULL,
    "juegoId" integer NOT NULL,
    "usuarioId" integer NOT NULL,
    aciertos integer NOT NULL,
    total integer NOT NULL,
    puntos integer DEFAULT 0 NOT NULL,
    fecha text NOT NULL
);


--
-- Name: PartidaJuego_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."PartidaJuego_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: PartidaJuego_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."PartidaJuego_id_seq" OWNED BY public."PartidaJuego".id;


--
-- Name: PartidaTrivia; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PartidaTrivia" (
    id integer NOT NULL,
    "usuarioId" integer NOT NULL,
    preguntas text NOT NULL,
    respuestas text DEFAULT '[]'::text NOT NULL,
    inicio text NOT NULL,
    fin text,
    aciertos integer,
    puntos integer
);


--
-- Name: PartidaTrivia_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."PartidaTrivia_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: PartidaTrivia_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."PartidaTrivia_id_seq" OWNED BY public."PartidaTrivia".id;


--
-- Name: PreguntaCapacitacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PreguntaCapacitacion" (
    id integer NOT NULL,
    "capacitacionId" integer NOT NULL,
    tipo text NOT NULL,
    enunciado text NOT NULL,
    opciones text DEFAULT '[]'::text NOT NULL,
    correctas text DEFAULT '[]'::text NOT NULL,
    tema text NOT NULL,
    orden integer NOT NULL,
    "moduloId" integer,
    explicacion text DEFAULT ''::text NOT NULL
);


--
-- Name: PreguntaCapacitacion_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."PreguntaCapacitacion_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: PreguntaCapacitacion_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."PreguntaCapacitacion_id_seq" OWNED BY public."PreguntaCapacitacion".id;


--
-- Name: PreguntaTrivia; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PreguntaTrivia" (
    id integer NOT NULL,
    enunciado text NOT NULL,
    opciones text NOT NULL,
    correcta integer NOT NULL,
    explicacion text DEFAULT ''::text NOT NULL,
    tema text NOT NULL,
    dificultad text NOT NULL,
    activa boolean DEFAULT true NOT NULL,
    "creadoEn" text NOT NULL,
    "actualizadoEn" text NOT NULL
);


--
-- Name: PreguntaTrivia_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."PreguntaTrivia_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: PreguntaTrivia_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."PreguntaTrivia_id_seq" OWNED BY public."PreguntaTrivia".id;


--
-- Name: Premio; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Premio" (
    id integer NOT NULL,
    nombre text NOT NULL,
    descripcion text DEFAULT ''::text NOT NULL,
    costo integer NOT NULL,
    stock integer NOT NULL,
    "imagenId" integer,
    activo boolean DEFAULT true NOT NULL,
    "creadoEn" text NOT NULL,
    "actualizadoEn" text NOT NULL,
    CONSTRAINT "Premio_costo_check" CHECK ((costo > 0)),
    CONSTRAINT "Premio_stock_check" CHECK ((stock >= 0))
);


--
-- Name: PremioFavorito; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."PremioFavorito" (
    "usuarioId" integer NOT NULL,
    "premioId" integer NOT NULL,
    "creadoEn" text NOT NULL
);


--
-- Name: Premio_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Premio_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Premio_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Premio_id_seq" OWNED BY public."Premio".id;


--
-- Name: ProductoCooperativa; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."ProductoCooperativa" (
    clave text NOT NULL,
    nombre text NOT NULL,
    tipo text NOT NULL,
    icono text NOT NULL,
    resumen text NOT NULL,
    condiciones text NOT NULL,
    orden integer NOT NULL,
    activo boolean DEFAULT true NOT NULL
);


--
-- Name: Publicacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Publicacion" (
    id integer NOT NULL,
    "autorId" integer NOT NULL,
    oficial boolean DEFAULT false NOT NULL,
    categoria text DEFAULT 'COMUNIDAD'::text NOT NULL,
    titulo text DEFAULT ''::text NOT NULL,
    texto text NOT NULL,
    "imagenId" integer,
    portada text,
    enlace text,
    estado text DEFAULT 'ACTIVA'::text NOT NULL,
    "fijadaHasta" text,
    "creadoEn" text NOT NULL,
    "actualizadoEn" text,
    CONSTRAINT "Publicacion_categoria_check" CHECK ((categoria = ANY (ARRAY['COMUNIDAD'::text, 'ANUNCIO'::text, 'PROGRAMA'::text, 'RETO'::text]))),
    CONSTRAINT "Publicacion_estado_check" CHECK ((estado = ANY (ARRAY['ACTIVA'::text, 'OCULTA'::text, 'ELIMINADA'::text])))
);


--
-- Name: Publicacion_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Publicacion_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Publicacion_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Publicacion_id_seq" OWNED BY public."Publicacion".id;


--
-- Name: Reaccion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Reaccion" (
    "publicacionId" integer NOT NULL,
    "usuarioId" integer NOT NULL,
    "creadoEn" text NOT NULL
);


--
-- Name: Recuperacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Recuperacion" (
    token text NOT NULL,
    "usuarioId" integer NOT NULL,
    expira text NOT NULL
);


--
-- Name: Referido; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Referido" (
    id integer NOT NULL,
    nombre text NOT NULL,
    correo text NOT NULL,
    celular text NOT NULL,
    estado text DEFAULT 'INICIAL'::text NOT NULL,
    "socioId" integer NOT NULL,
    "creadoEn" text NOT NULL,
    notas text DEFAULT ''::text,
    "eliminadoEn" text,
    "eliminadoPor" integer,
    "motivoBaja" text,
    "usuarioId" integer,
    "fechaDecision" text,
    campania text,
    provincia text,
    "correoIndice" text,
    causa text,
    "tipoCausa" text,
    intentos integer DEFAULT 0 NOT NULL,
    "ultimoIntento" text,
    "siguienteReintento" text,
    "campaniaId" integer,
    "linkEnviadoEn" text
);


--
-- Name: Referido_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Referido_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Referido_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Referido_id_seq" OWNED BY public."Referido".id;


--
-- Name: RegistroInstitucional; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."RegistroInstitucional" (
    "cuentaIndice" text NOT NULL,
    "tipoCuenta" text NOT NULL,
    "titularIndice" text NOT NULL,
    "correoIndice" text,
    habilitada boolean NOT NULL,
    "cargaId" integer NOT NULL,
    CONSTRAINT "RegistroInstitucional_tipoCuenta_check" CHECK (("tipoCuenta" = ANY (ARRAY['ahorros'::text, 'corriente'::text])))
);


--
-- Name: ReporteContenido; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."ReporteContenido" (
    id integer NOT NULL,
    "publicacionId" integer,
    "comentarioId" integer,
    "usuarioId" integer NOT NULL,
    motivo text NOT NULL,
    resuelto boolean DEFAULT false NOT NULL,
    "creadoEn" text NOT NULL,
    CONSTRAINT "ReporteContenido_check" CHECK ((("publicacionId" IS NULL) <> ("comentarioId" IS NULL))),
    CONSTRAINT "ReporteContenido_motivo_check" CHECK ((motivo = ANY (ARRAY['OFENSIVO'::text, 'SPAM'::text, 'FALSO'::text, 'OTRO'::text])))
);


--
-- Name: ReporteContenido_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."ReporteContenido_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ReporteContenido_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."ReporteContenido_id_seq" OWNED BY public."ReporteContenido".id;


--
-- Name: Reto; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Reto" (
    id integer NOT NULL,
    titulo text NOT NULL,
    descripcion text DEFAULT ''::text NOT NULL,
    actividad text NOT NULL,
    meta integer NOT NULL,
    puntos integer NOT NULL,
    inicio text NOT NULL,
    fin text NOT NULL,
    estado text DEFAULT 'ACTIVO'::text NOT NULL,
    "creadoEn" text NOT NULL,
    CONSTRAINT "Reto_check" CHECK ((fin > inicio)),
    CONSTRAINT "Reto_estado_check" CHECK ((estado = ANY (ARRAY['ACTIVO'::text, 'FINALIZADO'::text]))),
    CONSTRAINT "Reto_meta_check" CHECK (((meta >= 1) AND (meta <= 1000))),
    CONSTRAINT "Reto_puntos_check" CHECK (((puntos >= 1) AND (puntos <= 10000)))
);


--
-- Name: RetoCumplido; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."RetoCumplido" (
    "retoId" integer NOT NULL,
    "usuarioId" integer NOT NULL,
    fecha text NOT NULL
);


--
-- Name: Reto_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Reto_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Reto_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Reto_id_seq" OWNED BY public."Reto".id;


--
-- Name: Rol; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Rol" (
    clave text NOT NULL,
    nombre text NOT NULL,
    descripcion text DEFAULT ''::text NOT NULL,
    sistema boolean DEFAULT false NOT NULL,
    "requiereSegundoFactor" boolean DEFAULT false NOT NULL,
    "alcanceGlobal" boolean DEFAULT false NOT NULL,
    interfaz text DEFAULT 'COMUNIDAD'::text NOT NULL,
    disponibles text DEFAULT '[]'::text NOT NULL,
    obligatorios text DEFAULT '[]'::text NOT NULL,
    "creadoEn" text
);


--
-- Name: RolPermiso; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."RolPermiso" (
    rol text NOT NULL,
    modulos text NOT NULL
);


--
-- Name: Sesion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Sesion" (
    token text NOT NULL,
    "usuarioId" integer NOT NULL,
    expira text NOT NULL
);


--
-- Name: SolicitudContacto; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."SolicitudContacto" (
    id integer NOT NULL,
    "usuarioId" integer NOT NULL,
    producto text NOT NULL,
    canal text NOT NULL,
    horario text NOT NULL,
    mensaje text DEFAULT ''::text NOT NULL,
    estado text DEFAULT 'NUEVA'::text NOT NULL,
    "asesorId" integer,
    notas text DEFAULT '[]'::text NOT NULL,
    "consentimientoEn" text NOT NULL,
    "creadoEn" text NOT NULL,
    "actualizadoEn" text NOT NULL
);


--
-- Name: SolicitudContacto_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."SolicitudContacto_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: SolicitudContacto_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."SolicitudContacto_id_seq" OWNED BY public."SolicitudContacto".id;


--
-- Name: SumaMigracion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."SumaMigracion" (
    nombre text NOT NULL
);


--
-- Name: Taller; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Taller" (
    id integer NOT NULL,
    titulo text NOT NULL,
    descripcion text DEFAULT ''::text NOT NULL,
    fecha text NOT NULL,
    "duracionMin" integer NOT NULL,
    lugar text NOT NULL,
    enlace text,
    cupos integer NOT NULL,
    estado text DEFAULT 'PUBLICADO'::text NOT NULL,
    "creadoPor" integer,
    "creadoEn" text NOT NULL,
    "actualizadoEn" text NOT NULL,
    portada text,
    modalidad text DEFAULT 'PRESENCIAL'::text NOT NULL,
    facilitador text DEFAULT ''::text NOT NULL,
    agenda text DEFAULT '[]'::text NOT NULL,
    CONSTRAINT "Taller_cupos_check" CHECK ((cupos >= 1)),
    CONSTRAINT "Taller_estado_check" CHECK ((estado = ANY (ARRAY['PUBLICADO'::text, 'CANCELADO'::text])))
);


--
-- Name: Taller_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Taller_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Taller_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Taller_id_seq" OWNED BY public."Taller".id;


--
-- Name: TemporadaPuntos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."TemporadaPuntos" (
    id integer NOT NULL,
    nombre text NOT NULL,
    inicio text NOT NULL,
    fin text NOT NULL,
    estado text DEFAULT 'ABIERTA'::text NOT NULL,
    "cerradaEn" text,
    CONSTRAINT "TemporadaPuntos_check" CHECK ((fin > inicio)),
    CONSTRAINT "TemporadaPuntos_estado_check" CHECK ((estado = ANY (ARRAY['ABIERTA'::text, 'CERRADA'::text])))
);


--
-- Name: TemporadaPuntos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."TemporadaPuntos_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: TemporadaPuntos_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."TemporadaPuntos_id_seq" OWNED BY public."TemporadaPuntos".id;


--
-- Name: Usuario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Usuario" (
    id integer NOT NULL,
    cedula text,
    correo text NOT NULL,
    nombre text NOT NULL,
    rol text DEFAULT 'SOCIO'::text NOT NULL,
    "creadoEn" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "passwordHash" text,
    celular text,
    activo boolean DEFAULT true NOT NULL,
    cuenta text,
    "tipoCuenta" text,
    "intentosFallidos" integer DEFAULT 0 NOT NULL,
    "bloqueadoHasta" text,
    "cuentaEstado" text,
    "correoIndice" text,
    "codigoReferido" text,
    "cuentaIndice" text,
    "cuentaSolicitadaEn" text,
    "cuentaRevisadaEn" text,
    "correoVerificado" boolean DEFAULT true NOT NULL,
    "celularIndice" text,
    provincia text,
    "perfilPublico" boolean DEFAULT false NOT NULL,
    "bajaEn" text,
    "bajaMotivo" text,
    "titularIndice" text,
    "cuentaCausa" text,
    "cedulaIndice" text,
    vinculo text,
    "fechaNacimiento" text,
    "cedulaEn" text,
    "identidadDia" text,
    "identidadIntentos" integer DEFAULT 0 NOT NULL,
    "nombreCertificado" text,
    CONSTRAINT "Usuario_vinculo_check" CHECK ((vinculo = ANY (ARRAY['SOCIO'::text, 'CLIENTE'::text])))
);


--
-- Name: Usuario_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Usuario_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Usuario_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Usuario_id_seq" OWNED BY public."Usuario".id;


--
-- Name: ValidacionCuenta; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."ValidacionCuenta" (
    id integer NOT NULL,
    "usuarioId" integer NOT NULL,
    "tipoCuenta" text NOT NULL,
    estado text DEFAULT 'PENDIENTE'::text NOT NULL,
    "tipoCausa" text,
    causa text,
    intentos integer DEFAULT 0 NOT NULL,
    "ultimoIntento" text,
    "siguienteReintento" text,
    "reglaVersion" text,
    "fuenteReferencia" text,
    "fuenteFecha" text,
    "creadoEn" text NOT NULL,
    "resueltoEn" text,
    CONSTRAINT "ValidacionCuenta_estado_check" CHECK ((estado = ANY (ARRAY['PENDIENTE'::text, 'APROBADO'::text, 'RECHAZADO'::text]))),
    CONSTRAINT "ValidacionCuenta_tipoCausa_check" CHECK (("tipoCausa" = ANY (ARRAY['REQUISITO'::text, 'TECNICA'::text, 'INCUMPLIMIENTO'::text])))
);


--
-- Name: ValidacionCuenta_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."ValidacionCuenta_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ValidacionCuenta_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."ValidacionCuenta_id_seq" OWNED BY public."ValidacionCuenta".id;


--
-- Name: Valoracion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Valoracion" (
    actividad text NOT NULL,
    "actividadId" integer NOT NULL,
    "usuarioId" integer NOT NULL,
    respuestas text NOT NULL,
    comentario text DEFAULT ''::text NOT NULL,
    fecha text NOT NULL
);


--
-- Name: VerificacionCooperativa; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."VerificacionCooperativa" (
    id integer NOT NULL,
    origen text NOT NULL,
    fecha text NOT NULL,
    completa boolean NOT NULL,
    consultadas integer DEFAULT 0 NOT NULL,
    "nuevosSocios" integer DEFAULT 0 NOT NULL,
    CONSTRAINT "VerificacionCooperativa_origen_check" CHECK ((origen = ANY (ARRAY['AUTOMATICA'::text, 'MANUAL'::text])))
);


--
-- Name: VerificacionCooperativa_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."VerificacionCooperativa_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: VerificacionCooperativa_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."VerificacionCooperativa_id_seq" OWNED BY public."VerificacionCooperativa".id;


--
-- Name: pub_archivo; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.pub_archivo AS
 SELECT id,
    nombre,
    tipo
   FROM public."Archivo";


--
-- Name: pub_persona; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.pub_persona AS
 SELECT u.id,
    u.nombre,
    u.correo,
    u.celular,
    u.provincia,
    u.rol,
    u.activo,
    u."perfilPublico",
    COALESCE(((r.interfaz = 'COMUNIDAD'::text) AND (NOT r."alcanceGlobal")), false) AS participante,
    COALESCE(u."nombreCertificado", u.nombre) AS "nombreCertificado"
   FROM (public."Usuario" u
     LEFT JOIN public."Rol" r ON ((r.clave = u.rol)));


--
-- Name: Actividad id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Actividad" ALTER COLUMN id SET DEFAULT nextval('public."Actividad_id_seq"'::regclass);


--
-- Name: Archivo id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Archivo" ALTER COLUMN id SET DEFAULT nextval('public."Archivo_id_seq"'::regclass);


--
-- Name: Campania id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Campania" ALTER COLUMN id SET DEFAULT nextval('public."Campania_id_seq"'::regclass);


--
-- Name: Canje id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Canje" ALTER COLUMN id SET DEFAULT nextval('public."Canje_id_seq"'::regclass);


--
-- Name: Capacitacion id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Capacitacion" ALTER COLUMN id SET DEFAULT nextval('public."Capacitacion_id_seq"'::regclass);


--
-- Name: CargaInstitucional id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CargaInstitucional" ALTER COLUMN id SET DEFAULT nextval('public."CargaInstitucional_id_seq"'::regclass);


--
-- Name: Comentario id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Comentario" ALTER COLUMN id SET DEFAULT nextval('public."Comentario_id_seq"'::regclass);


--
-- Name: Convenio id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Convenio" ALTER COLUMN id SET DEFAULT nextval('public."Convenio_id_seq"'::regclass);


--
-- Name: FuenteIA id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."FuenteIA" ALTER COLUMN id SET DEFAULT nextval('public."FuenteIA_id_seq"'::regclass);


--
-- Name: Insignia id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Insignia" ALTER COLUMN id SET DEFAULT nextval('public."Insignia_id_seq"'::regclass);


--
-- Name: IntentoCapacitacion id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."IntentoCapacitacion" ALTER COLUMN id SET DEFAULT nextval('public."IntentoCapacitacion_id_seq"'::regclass);


--
-- Name: Juego id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Juego" ALTER COLUMN id SET DEFAULT nextval('public."Juego_id_seq"'::regclass);


--
-- Name: MaterialCapacitacion id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MaterialCapacitacion" ALTER COLUMN id SET DEFAULT nextval('public."MaterialCapacitacion_id_seq"'::regclass);


--
-- Name: ModuloCapacitacion id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ModuloCapacitacion" ALTER COLUMN id SET DEFAULT nextval('public."ModuloCapacitacion_id_seq"'::regclass);


--
-- Name: Nivel id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Nivel" ALTER COLUMN id SET DEFAULT nextval('public."Nivel_id_seq"'::regclass);


--
-- Name: Notificacion id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Notificacion" ALTER COLUMN id SET DEFAULT nextval('public."Notificacion_id_seq"'::regclass);


--
-- Name: PartidaJuego id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PartidaJuego" ALTER COLUMN id SET DEFAULT nextval('public."PartidaJuego_id_seq"'::regclass);


--
-- Name: PartidaTrivia id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PartidaTrivia" ALTER COLUMN id SET DEFAULT nextval('public."PartidaTrivia_id_seq"'::regclass);


--
-- Name: PreguntaCapacitacion id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PreguntaCapacitacion" ALTER COLUMN id SET DEFAULT nextval('public."PreguntaCapacitacion_id_seq"'::regclass);


--
-- Name: PreguntaTrivia id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PreguntaTrivia" ALTER COLUMN id SET DEFAULT nextval('public."PreguntaTrivia_id_seq"'::regclass);


--
-- Name: Premio id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Premio" ALTER COLUMN id SET DEFAULT nextval('public."Premio_id_seq"'::regclass);


--
-- Name: Publicacion id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Publicacion" ALTER COLUMN id SET DEFAULT nextval('public."Publicacion_id_seq"'::regclass);


--
-- Name: Referido id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Referido" ALTER COLUMN id SET DEFAULT nextval('public."Referido_id_seq"'::regclass);


--
-- Name: ReporteContenido id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ReporteContenido" ALTER COLUMN id SET DEFAULT nextval('public."ReporteContenido_id_seq"'::regclass);


--
-- Name: Reto id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Reto" ALTER COLUMN id SET DEFAULT nextval('public."Reto_id_seq"'::regclass);


--
-- Name: SolicitudContacto id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SolicitudContacto" ALTER COLUMN id SET DEFAULT nextval('public."SolicitudContacto_id_seq"'::regclass);


--
-- Name: Taller id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Taller" ALTER COLUMN id SET DEFAULT nextval('public."Taller_id_seq"'::regclass);


--
-- Name: TemporadaPuntos id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TemporadaPuntos" ALTER COLUMN id SET DEFAULT nextval('public."TemporadaPuntos_id_seq"'::regclass);


--
-- Name: Usuario id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Usuario" ALTER COLUMN id SET DEFAULT nextval('public."Usuario_id_seq"'::regclass);


--
-- Name: ValidacionCuenta id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ValidacionCuenta" ALTER COLUMN id SET DEFAULT nextval('public."ValidacionCuenta_id_seq"'::regclass);


--
-- Name: VerificacionCooperativa id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."VerificacionCooperativa" ALTER COLUMN id SET DEFAULT nextval('public."VerificacionCooperativa_id_seq"'::regclass);


--
-- Name: AceptacionTerminos AceptacionTerminos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AceptacionTerminos"
    ADD CONSTRAINT "AceptacionTerminos_pkey" PRIMARY KEY ("usuarioId", version);


--
-- Name: Actividad Actividad_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Actividad"
    ADD CONSTRAINT "Actividad_pkey" PRIMARY KEY (id);


--
-- Name: Archivo Archivo_clave_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Archivo"
    ADD CONSTRAINT "Archivo_clave_key" UNIQUE (clave);


--
-- Name: Archivo Archivo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Archivo"
    ADD CONSTRAINT "Archivo_pkey" PRIMARY KEY (id);


--
-- Name: AvisoPrivacidad AvisoPrivacidad_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AvisoPrivacidad"
    ADD CONSTRAINT "AvisoPrivacidad_pkey" PRIMARY KEY (version);


--
-- Name: CambioCorreo CambioCorreo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CambioCorreo"
    ADD CONSTRAINT "CambioCorreo_pkey" PRIMARY KEY ("usuarioId");


--
-- Name: Campania Campania_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Campania"
    ADD CONSTRAINT "Campania_pkey" PRIMARY KEY (id);


--
-- Name: Canje Canje_codigo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Canje"
    ADD CONSTRAINT "Canje_codigo_key" UNIQUE (codigo);


--
-- Name: Canje Canje_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Canje"
    ADD CONSTRAINT "Canje_pkey" PRIMARY KEY (id);


--
-- Name: Capacitacion Capacitacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Capacitacion"
    ADD CONSTRAINT "Capacitacion_pkey" PRIMARY KEY (id);


--
-- Name: CargaInstitucional CargaInstitucional_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CargaInstitucional"
    ADD CONSTRAINT "CargaInstitucional_pkey" PRIMARY KEY (id);


--
-- Name: Certificado Certificado_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Certificado"
    ADD CONSTRAINT "Certificado_pkey" PRIMARY KEY (codigo);


--
-- Name: Certificado Certificado_usuarioId_capacitacionId_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Certificado"
    ADD CONSTRAINT "Certificado_usuarioId_capacitacionId_key" UNIQUE ("usuarioId", "capacitacionId");


--
-- Name: Comentario Comentario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Comentario"
    ADD CONSTRAINT "Comentario_pkey" PRIMARY KEY (id);


--
-- Name: Configuracion Configuracion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Configuracion"
    ADD CONSTRAINT "Configuracion_pkey" PRIMARY KEY (clave);


--
-- Name: ConfirmacionCorreo ConfirmacionCorreo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ConfirmacionCorreo"
    ADD CONSTRAINT "ConfirmacionCorreo_pkey" PRIMARY KEY ("usuarioId");


--
-- Name: ConfirmacionCorreo ConfirmacionCorreo_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ConfirmacionCorreo"
    ADD CONSTRAINT "ConfirmacionCorreo_token_key" UNIQUE (token);


--
-- Name: Convenio Convenio_marca_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Convenio"
    ADD CONSTRAINT "Convenio_marca_key" UNIQUE (marca);


--
-- Name: Convenio Convenio_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Convenio"
    ADD CONSTRAINT "Convenio_pkey" PRIMARY KEY (id);


--
-- Name: CorreoPendiente CorreoPendiente_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CorreoPendiente"
    ADD CONSTRAINT "CorreoPendiente_pkey" PRIMARY KEY (id);


--
-- Name: DosFactor DosFactor_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."DosFactor"
    ADD CONSTRAINT "DosFactor_pkey" PRIMARY KEY (id);


--
-- Name: FuenteIA FuenteIA_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."FuenteIA"
    ADD CONSTRAINT "FuenteIA_pkey" PRIMARY KEY (id);


--
-- Name: InscripcionCapacitacion InscripcionCapacitacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InscripcionCapacitacion"
    ADD CONSTRAINT "InscripcionCapacitacion_pkey" PRIMARY KEY ("capacitacionId", "usuarioId");


--
-- Name: InscripcionTaller InscripcionTaller_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InscripcionTaller"
    ADD CONSTRAINT "InscripcionTaller_pkey" PRIMARY KEY ("tallerId", "usuarioId");


--
-- Name: InsigniaUsuario InsigniaUsuario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InsigniaUsuario"
    ADD CONSTRAINT "InsigniaUsuario_pkey" PRIMARY KEY ("insigniaId", "usuarioId");


--
-- Name: Insignia Insignia_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Insignia"
    ADD CONSTRAINT "Insignia_pkey" PRIMARY KEY (id);


--
-- Name: IntentoCapacitacion IntentoCapacitacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."IntentoCapacitacion"
    ADD CONSTRAINT "IntentoCapacitacion_pkey" PRIMARY KEY (id);


--
-- Name: Juego Juego_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Juego"
    ADD CONSTRAINT "Juego_pkey" PRIMARY KEY (id);


--
-- Name: MaterialCapacitacion MaterialCapacitacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MaterialCapacitacion"
    ADD CONSTRAINT "MaterialCapacitacion_pkey" PRIMARY KEY (id);


--
-- Name: MetaCanje MetaCanje_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MetaCanje"
    ADD CONSTRAINT "MetaCanje_pkey" PRIMARY KEY ("usuarioId");


--
-- Name: ModuloCapacitacion ModuloCapacitacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ModuloCapacitacion"
    ADD CONSTRAINT "ModuloCapacitacion_pkey" PRIMARY KEY (id);


--
-- Name: Modulo Modulo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Modulo"
    ADD CONSTRAINT "Modulo_pkey" PRIMARY KEY (clave);


--
-- Name: MovimientoPuntos MovimientoPuntos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MovimientoPuntos"
    ADD CONSTRAINT "MovimientoPuntos_pkey" PRIMARY KEY (clave);


--
-- Name: Nivel Nivel_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Nivel"
    ADD CONSTRAINT "Nivel_pkey" PRIMARY KEY (id);


--
-- Name: Nivel Nivel_umbral_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Nivel"
    ADD CONSTRAINT "Nivel_umbral_key" UNIQUE (umbral);


--
-- Name: Notificacion Notificacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Notificacion"
    ADD CONSTRAINT "Notificacion_pkey" PRIMARY KEY (id);


--
-- Name: PartidaJuego PartidaJuego_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PartidaJuego"
    ADD CONSTRAINT "PartidaJuego_pkey" PRIMARY KEY (id);


--
-- Name: PartidaTrivia PartidaTrivia_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PartidaTrivia"
    ADD CONSTRAINT "PartidaTrivia_pkey" PRIMARY KEY (id);


--
-- Name: PreguntaCapacitacion PreguntaCapacitacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PreguntaCapacitacion"
    ADD CONSTRAINT "PreguntaCapacitacion_pkey" PRIMARY KEY (id);


--
-- Name: PreguntaTrivia PreguntaTrivia_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PreguntaTrivia"
    ADD CONSTRAINT "PreguntaTrivia_pkey" PRIMARY KEY (id);


--
-- Name: PremioFavorito PremioFavorito_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PremioFavorito"
    ADD CONSTRAINT "PremioFavorito_pkey" PRIMARY KEY ("usuarioId", "premioId");


--
-- Name: Premio Premio_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Premio"
    ADD CONSTRAINT "Premio_pkey" PRIMARY KEY (id);


--
-- Name: ProductoCooperativa ProductoCooperativa_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ProductoCooperativa"
    ADD CONSTRAINT "ProductoCooperativa_pkey" PRIMARY KEY (clave);


--
-- Name: Publicacion Publicacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Publicacion"
    ADD CONSTRAINT "Publicacion_pkey" PRIMARY KEY (id);


--
-- Name: Reaccion Reaccion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Reaccion"
    ADD CONSTRAINT "Reaccion_pkey" PRIMARY KEY ("publicacionId", "usuarioId");


--
-- Name: Recuperacion Recuperacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Recuperacion"
    ADD CONSTRAINT "Recuperacion_pkey" PRIMARY KEY (token);


--
-- Name: Referido Referido_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Referido"
    ADD CONSTRAINT "Referido_pkey" PRIMARY KEY (id);


--
-- Name: RegistroInstitucional RegistroInstitucional_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RegistroInstitucional"
    ADD CONSTRAINT "RegistroInstitucional_pkey" PRIMARY KEY ("cuentaIndice");


--
-- Name: ReporteContenido ReporteContenido_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ReporteContenido"
    ADD CONSTRAINT "ReporteContenido_pkey" PRIMARY KEY (id);


--
-- Name: RetoCumplido RetoCumplido_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RetoCumplido"
    ADD CONSTRAINT "RetoCumplido_pkey" PRIMARY KEY ("retoId", "usuarioId");


--
-- Name: Reto Reto_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Reto"
    ADD CONSTRAINT "Reto_pkey" PRIMARY KEY (id);


--
-- Name: RolPermiso RolPermiso_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RolPermiso"
    ADD CONSTRAINT "RolPermiso_pkey" PRIMARY KEY (rol);


--
-- Name: Rol Rol_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Rol"
    ADD CONSTRAINT "Rol_pkey" PRIMARY KEY (clave);


--
-- Name: Sesion Sesion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Sesion"
    ADD CONSTRAINT "Sesion_pkey" PRIMARY KEY (token);


--
-- Name: SolicitudContacto SolicitudContacto_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SolicitudContacto"
    ADD CONSTRAINT "SolicitudContacto_pkey" PRIMARY KEY (id);


--
-- Name: SumaMigracion SumaMigracion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SumaMigracion"
    ADD CONSTRAINT "SumaMigracion_pkey" PRIMARY KEY (nombre);


--
-- Name: Taller Taller_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Taller"
    ADD CONSTRAINT "Taller_pkey" PRIMARY KEY (id);


--
-- Name: TemporadaPuntos TemporadaPuntos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TemporadaPuntos"
    ADD CONSTRAINT "TemporadaPuntos_pkey" PRIMARY KEY (id);


--
-- Name: Usuario Usuario_cedula_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Usuario"
    ADD CONSTRAINT "Usuario_cedula_key" UNIQUE (cedula);


--
-- Name: Usuario Usuario_correo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Usuario"
    ADD CONSTRAINT "Usuario_correo_key" UNIQUE (correo);


--
-- Name: Usuario Usuario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Usuario"
    ADD CONSTRAINT "Usuario_pkey" PRIMARY KEY (id);


--
-- Name: ValidacionCuenta ValidacionCuenta_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ValidacionCuenta"
    ADD CONSTRAINT "ValidacionCuenta_pkey" PRIMARY KEY (id);


--
-- Name: Valoracion Valoracion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Valoracion"
    ADD CONSTRAINT "Valoracion_pkey" PRIMARY KEY (actividad, "actividadId", "usuarioId");


--
-- Name: VerificacionCooperativa VerificacionCooperativa_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."VerificacionCooperativa"
    ADD CONSTRAINT "VerificacionCooperativa_pkey" PRIMARY KEY (id);


--
-- Name: Actividad_fecha_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Actividad_fecha_idx" ON public."Actividad" USING btree (fecha);


--
-- Name: Referido_socioId_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "Referido_socioId_idx" ON public."Referido" USING btree ("socioId");


--
-- Name: aviso_privacidad_un_vigente; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX aviso_privacidad_un_vigente ON public."AvisoPrivacidad" USING btree (vigente) WHERE vigente;


--
-- Name: campania_estado; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX campania_estado ON public."Campania" USING btree (estado);


--
-- Name: canje_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX canje_fecha ON public."Canje" USING btree ("creadoEn" DESC);


--
-- Name: canje_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX canje_usuario ON public."Canje" USING btree ("usuarioId", id DESC);


--
-- Name: comentario_publicacion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX comentario_publicacion ON public."Comentario" USING btree ("publicacionId", id);


--
-- Name: correo_por_enviar; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX correo_por_enviar ON public."CorreoPendiente" USING btree ("creadoEn") WHERE (estado = ANY (ARRAY['PENDIENTE'::text, 'ENCOLADO'::text]));


--
-- Name: intento_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX intento_usuario ON public."IntentoCapacitacion" USING btree ("usuarioId", "capacitacionId", fecha DESC);


--
-- Name: juego_estado; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX juego_estado ON public."Juego" USING btree (estado, "publicadoEn" DESC);


--
-- Name: modulo_capacitacion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX modulo_capacitacion ON public."ModuloCapacitacion" USING btree ("capacitacionId", orden);


--
-- Name: movimiento_logro; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX movimiento_logro ON public."MovimientoPuntos" USING btree ("usuarioId", actividad, fecha) WHERE "cuentaLogro";


--
-- Name: movimiento_temporada; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX movimiento_temporada ON public."MovimientoPuntos" USING btree ("temporadaId", "usuarioId");


--
-- Name: movimiento_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX movimiento_usuario ON public."MovimientoPuntos" USING btree ("usuarioId");


--
-- Name: movimiento_usuario_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX movimiento_usuario_fecha ON public."MovimientoPuntos" USING btree ("usuarioId", fecha DESC);


--
-- Name: notificacion_clave; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX notificacion_clave ON public."Notificacion" USING btree (clave);


--
-- Name: notificacion_destinatario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX notificacion_destinatario ON public."Notificacion" USING btree ("usuarioId", id);


--
-- Name: partida_juego_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX partida_juego_usuario ON public."PartidaJuego" USING btree ("usuarioId", fecha DESC);


--
-- Name: partida_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX partida_usuario ON public."PartidaTrivia" USING btree ("usuarioId", inicio DESC);


--
-- Name: premio_nombre; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX premio_nombre ON public."Premio" USING btree (lower(nombre));


--
-- Name: publicacion_muro; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX publicacion_muro ON public."Publicacion" USING btree (estado, id DESC);


--
-- Name: referido_correo_activo; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX referido_correo_activo ON public."Referido" USING btree (correo) WHERE ("eliminadoEn" IS NULL);


--
-- Name: referido_correo_indice; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX referido_correo_indice ON public."Referido" USING btree (COALESCE("correoIndice", correo)) WHERE ("eliminadoEn" IS NULL);


--
-- Name: referido_usuario_exitoso; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX referido_usuario_exitoso ON public."Referido" USING btree ("usuarioId") WHERE ((estado = 'EXITOSO'::text) AND ("eliminadoEn" IS NULL) AND ("usuarioId" IS NOT NULL));


--
-- Name: reporte_comentario; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX reporte_comentario ON public."ReporteContenido" USING btree ("comentarioId", "usuarioId") WHERE ("comentarioId" IS NOT NULL);


--
-- Name: reporte_publicacion; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX reporte_publicacion ON public."ReporteContenido" USING btree ("publicacionId", "usuarioId") WHERE ("publicacionId" IS NOT NULL);


--
-- Name: solicitud_abierta; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX solicitud_abierta ON public."SolicitudContacto" USING btree ("usuarioId", producto) WHERE (estado = ANY (ARRAY['NUEVA'::text, 'CONTACTADA'::text, 'EN_TRAMITE'::text]));


--
-- Name: temporada_abierta; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX temporada_abierta ON public."TemporadaPuntos" USING btree (estado) WHERE (estado = 'ABIERTA'::text);


--
-- Name: usuario_cedula_indice; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX usuario_cedula_indice ON public."Usuario" USING btree ("cedulaIndice") WHERE ("cedulaIndice" IS NOT NULL);


--
-- Name: usuario_celular_indice; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX usuario_celular_indice ON public."Usuario" USING btree (COALESCE("celularIndice", celular));


--
-- Name: usuario_codigo_referido; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX usuario_codigo_referido ON public."Usuario" USING btree ("codigoReferido");


--
-- Name: usuario_correo_indice; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX usuario_correo_indice ON public."Usuario" USING btree (COALESCE("correoIndice", correo));


--
-- Name: usuario_cuenta_indice; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX usuario_cuenta_indice ON public."Usuario" USING btree (COALESCE("cuentaIndice", cuenta));


--
-- Name: validacion_pendiente_unica; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX validacion_pendiente_unica ON public."ValidacionCuenta" USING btree ("usuarioId") WHERE (estado = 'PENDIENTE'::text);


--
-- Name: validacion_reintento; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX validacion_reintento ON public."ValidacionCuenta" USING btree ("siguienteReintento") WHERE (estado = 'PENDIENTE'::text);


--
-- Name: verificacion_cooperativa_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX verificacion_cooperativa_fecha ON public."VerificacionCooperativa" USING btree (fecha);


--
-- Name: Actividad actividad_inmutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER actividad_inmutable BEFORE DELETE OR UPDATE ON public."Actividad" FOR EACH ROW EXECUTE FUNCTION public.bitacora_inmutable();


--
-- Name: Notificacion avisar_notificacion; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER avisar_notificacion AFTER INSERT OR UPDATE OF leida ON public."Notificacion" FOR EACH ROW EXECUTE FUNCTION public.avisar_notificacion();


--
-- Name: AceptacionTerminos AceptacionTerminos_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AceptacionTerminos"
    ADD CONSTRAINT "AceptacionTerminos_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: AceptacionTerminos AceptacionTerminos_version_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AceptacionTerminos"
    ADD CONSTRAINT "AceptacionTerminos_version_fkey" FOREIGN KEY (version) REFERENCES public."AvisoPrivacidad"(version);


--
-- Name: Actividad Actividad_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Actividad"
    ADD CONSTRAINT "Actividad_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: Archivo Archivo_creadoPor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Archivo"
    ADD CONSTRAINT "Archivo_creadoPor_fkey" FOREIGN KEY ("creadoPor") REFERENCES public."Usuario"(id);


--
-- Name: AvisoPrivacidad AvisoPrivacidad_publicadoPor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AvisoPrivacidad"
    ADD CONSTRAINT "AvisoPrivacidad_publicadoPor_fkey" FOREIGN KEY ("publicadoPor") REFERENCES public."Usuario"(id);


--
-- Name: CambioCorreo CambioCorreo_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."CambioCorreo"
    ADD CONSTRAINT "CambioCorreo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id) ON DELETE CASCADE;


--
-- Name: Campania Campania_creadoPor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Campania"
    ADD CONSTRAINT "Campania_creadoPor_fkey" FOREIGN KEY ("creadoPor") REFERENCES public."Usuario"(id);


--
-- Name: Canje Canje_premioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Canje"
    ADD CONSTRAINT "Canje_premioId_fkey" FOREIGN KEY ("premioId") REFERENCES public."Premio"(id);


--
-- Name: Canje Canje_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Canje"
    ADD CONSTRAINT "Canje_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: Capacitacion Capacitacion_creadoPor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Capacitacion"
    ADD CONSTRAINT "Capacitacion_creadoPor_fkey" FOREIGN KEY ("creadoPor") REFERENCES public."Usuario"(id);


--
-- Name: Certificado Certificado_capacitacionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Certificado"
    ADD CONSTRAINT "Certificado_capacitacionId_fkey" FOREIGN KEY ("capacitacionId") REFERENCES public."Capacitacion"(id);


--
-- Name: Certificado Certificado_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Certificado"
    ADD CONSTRAINT "Certificado_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: Comentario Comentario_autorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Comentario"
    ADD CONSTRAINT "Comentario_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES public."Usuario"(id);


--
-- Name: Comentario Comentario_publicacionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Comentario"
    ADD CONSTRAINT "Comentario_publicacionId_fkey" FOREIGN KEY ("publicacionId") REFERENCES public."Publicacion"(id);


--
-- Name: ConfirmacionCorreo ConfirmacionCorreo_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ConfirmacionCorreo"
    ADD CONSTRAINT "ConfirmacionCorreo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id) ON DELETE CASCADE;


--
-- Name: DosFactor DosFactor_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."DosFactor"
    ADD CONSTRAINT "DosFactor_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id) ON DELETE CASCADE;


--
-- Name: FuenteIA FuenteIA_creadoPor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."FuenteIA"
    ADD CONSTRAINT "FuenteIA_creadoPor_fkey" FOREIGN KEY ("creadoPor") REFERENCES public."Usuario"(id);


--
-- Name: InscripcionCapacitacion InscripcionCapacitacion_capacitacionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InscripcionCapacitacion"
    ADD CONSTRAINT "InscripcionCapacitacion_capacitacionId_fkey" FOREIGN KEY ("capacitacionId") REFERENCES public."Capacitacion"(id) ON DELETE CASCADE;


--
-- Name: InscripcionCapacitacion InscripcionCapacitacion_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InscripcionCapacitacion"
    ADD CONSTRAINT "InscripcionCapacitacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: InscripcionTaller InscripcionTaller_tallerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InscripcionTaller"
    ADD CONSTRAINT "InscripcionTaller_tallerId_fkey" FOREIGN KEY ("tallerId") REFERENCES public."Taller"(id);


--
-- Name: InscripcionTaller InscripcionTaller_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InscripcionTaller"
    ADD CONSTRAINT "InscripcionTaller_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: InsigniaUsuario InsigniaUsuario_insigniaId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InsigniaUsuario"
    ADD CONSTRAINT "InsigniaUsuario_insigniaId_fkey" FOREIGN KEY ("insigniaId") REFERENCES public."Insignia"(id);


--
-- Name: InsigniaUsuario InsigniaUsuario_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."InsigniaUsuario"
    ADD CONSTRAINT "InsigniaUsuario_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: IntentoCapacitacion IntentoCapacitacion_capacitacionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."IntentoCapacitacion"
    ADD CONSTRAINT "IntentoCapacitacion_capacitacionId_fkey" FOREIGN KEY ("capacitacionId") REFERENCES public."Capacitacion"(id);


--
-- Name: IntentoCapacitacion IntentoCapacitacion_moduloId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."IntentoCapacitacion"
    ADD CONSTRAINT "IntentoCapacitacion_moduloId_fkey" FOREIGN KEY ("moduloId") REFERENCES public."ModuloCapacitacion"(id) ON DELETE CASCADE;


--
-- Name: IntentoCapacitacion IntentoCapacitacion_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."IntentoCapacitacion"
    ADD CONSTRAINT "IntentoCapacitacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: Juego Juego_creadoPor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Juego"
    ADD CONSTRAINT "Juego_creadoPor_fkey" FOREIGN KEY ("creadoPor") REFERENCES public."Usuario"(id);


--
-- Name: MaterialCapacitacion MaterialCapacitacion_archivoId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MaterialCapacitacion"
    ADD CONSTRAINT "MaterialCapacitacion_archivoId_fkey" FOREIGN KEY ("archivoId") REFERENCES public."Archivo"(id);


--
-- Name: MaterialCapacitacion MaterialCapacitacion_capacitacionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MaterialCapacitacion"
    ADD CONSTRAINT "MaterialCapacitacion_capacitacionId_fkey" FOREIGN KEY ("capacitacionId") REFERENCES public."Capacitacion"(id) ON DELETE CASCADE;


--
-- Name: MaterialCapacitacion MaterialCapacitacion_moduloId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MaterialCapacitacion"
    ADD CONSTRAINT "MaterialCapacitacion_moduloId_fkey" FOREIGN KEY ("moduloId") REFERENCES public."ModuloCapacitacion"(id) ON DELETE CASCADE;


--
-- Name: MetaCanje MetaCanje_premioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MetaCanje"
    ADD CONSTRAINT "MetaCanje_premioId_fkey" FOREIGN KEY ("premioId") REFERENCES public."Premio"(id);


--
-- Name: MetaCanje MetaCanje_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MetaCanje"
    ADD CONSTRAINT "MetaCanje_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: ModuloCapacitacion ModuloCapacitacion_capacitacionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ModuloCapacitacion"
    ADD CONSTRAINT "ModuloCapacitacion_capacitacionId_fkey" FOREIGN KEY ("capacitacionId") REFERENCES public."Capacitacion"(id) ON DELETE CASCADE;


--
-- Name: MovimientoPuntos MovimientoPuntos_campaniaId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MovimientoPuntos"
    ADD CONSTRAINT "MovimientoPuntos_campaniaId_fkey" FOREIGN KEY ("campaniaId") REFERENCES public."Campania"(id);


--
-- Name: MovimientoPuntos MovimientoPuntos_referidoId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MovimientoPuntos"
    ADD CONSTRAINT "MovimientoPuntos_referidoId_fkey" FOREIGN KEY ("referidoId") REFERENCES public."Referido"(id);


--
-- Name: MovimientoPuntos MovimientoPuntos_temporadaId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MovimientoPuntos"
    ADD CONSTRAINT "MovimientoPuntos_temporadaId_fkey" FOREIGN KEY ("temporadaId") REFERENCES public."TemporadaPuntos"(id);


--
-- Name: MovimientoPuntos MovimientoPuntos_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."MovimientoPuntos"
    ADD CONSTRAINT "MovimientoPuntos_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: Notificacion Notificacion_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Notificacion"
    ADD CONSTRAINT "Notificacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id) ON DELETE CASCADE;


--
-- Name: PartidaJuego PartidaJuego_juegoId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PartidaJuego"
    ADD CONSTRAINT "PartidaJuego_juegoId_fkey" FOREIGN KEY ("juegoId") REFERENCES public."Juego"(id);


--
-- Name: PartidaJuego PartidaJuego_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PartidaJuego"
    ADD CONSTRAINT "PartidaJuego_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: PartidaTrivia PartidaTrivia_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PartidaTrivia"
    ADD CONSTRAINT "PartidaTrivia_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: PreguntaCapacitacion PreguntaCapacitacion_capacitacionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PreguntaCapacitacion"
    ADD CONSTRAINT "PreguntaCapacitacion_capacitacionId_fkey" FOREIGN KEY ("capacitacionId") REFERENCES public."Capacitacion"(id) ON DELETE CASCADE;


--
-- Name: PreguntaCapacitacion PreguntaCapacitacion_moduloId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PreguntaCapacitacion"
    ADD CONSTRAINT "PreguntaCapacitacion_moduloId_fkey" FOREIGN KEY ("moduloId") REFERENCES public."ModuloCapacitacion"(id) ON DELETE CASCADE;


--
-- Name: PremioFavorito PremioFavorito_premioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PremioFavorito"
    ADD CONSTRAINT "PremioFavorito_premioId_fkey" FOREIGN KEY ("premioId") REFERENCES public."Premio"(id);


--
-- Name: PremioFavorito PremioFavorito_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."PremioFavorito"
    ADD CONSTRAINT "PremioFavorito_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: Premio Premio_imagenId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Premio"
    ADD CONSTRAINT "Premio_imagenId_fkey" FOREIGN KEY ("imagenId") REFERENCES public."Archivo"(id);


--
-- Name: Publicacion Publicacion_autorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Publicacion"
    ADD CONSTRAINT "Publicacion_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES public."Usuario"(id);


--
-- Name: Publicacion Publicacion_imagenId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Publicacion"
    ADD CONSTRAINT "Publicacion_imagenId_fkey" FOREIGN KEY ("imagenId") REFERENCES public."Archivo"(id);


--
-- Name: Reaccion Reaccion_publicacionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Reaccion"
    ADD CONSTRAINT "Reaccion_publicacionId_fkey" FOREIGN KEY ("publicacionId") REFERENCES public."Publicacion"(id);


--
-- Name: Reaccion Reaccion_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Reaccion"
    ADD CONSTRAINT "Reaccion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: Recuperacion Recuperacion_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Recuperacion"
    ADD CONSTRAINT "Recuperacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id) ON DELETE CASCADE;


--
-- Name: Referido Referido_eliminadoPor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Referido"
    ADD CONSTRAINT "Referido_eliminadoPor_fkey" FOREIGN KEY ("eliminadoPor") REFERENCES public."Usuario"(id);


--
-- Name: Referido Referido_socioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Referido"
    ADD CONSTRAINT "Referido_socioId_fkey" FOREIGN KEY ("socioId") REFERENCES public."Usuario"(id);


--
-- Name: Referido Referido_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Referido"
    ADD CONSTRAINT "Referido_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: RegistroInstitucional RegistroInstitucional_cargaId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RegistroInstitucional"
    ADD CONSTRAINT "RegistroInstitucional_cargaId_fkey" FOREIGN KEY ("cargaId") REFERENCES public."CargaInstitucional"(id);


--
-- Name: ReporteContenido ReporteContenido_comentarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ReporteContenido"
    ADD CONSTRAINT "ReporteContenido_comentarioId_fkey" FOREIGN KEY ("comentarioId") REFERENCES public."Comentario"(id);


--
-- Name: ReporteContenido ReporteContenido_publicacionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ReporteContenido"
    ADD CONSTRAINT "ReporteContenido_publicacionId_fkey" FOREIGN KEY ("publicacionId") REFERENCES public."Publicacion"(id);


--
-- Name: ReporteContenido ReporteContenido_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ReporteContenido"
    ADD CONSTRAINT "ReporteContenido_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: RetoCumplido RetoCumplido_retoId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RetoCumplido"
    ADD CONSTRAINT "RetoCumplido_retoId_fkey" FOREIGN KEY ("retoId") REFERENCES public."Reto"(id);


--
-- Name: RetoCumplido RetoCumplido_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."RetoCumplido"
    ADD CONSTRAINT "RetoCumplido_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: Sesion Sesion_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Sesion"
    ADD CONSTRAINT "Sesion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id) ON DELETE CASCADE;


--
-- Name: SolicitudContacto SolicitudContacto_asesorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SolicitudContacto"
    ADD CONSTRAINT "SolicitudContacto_asesorId_fkey" FOREIGN KEY ("asesorId") REFERENCES public."Usuario"(id);


--
-- Name: SolicitudContacto SolicitudContacto_producto_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SolicitudContacto"
    ADD CONSTRAINT "SolicitudContacto_producto_fkey" FOREIGN KEY (producto) REFERENCES public."ProductoCooperativa"(clave);


--
-- Name: SolicitudContacto SolicitudContacto_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."SolicitudContacto"
    ADD CONSTRAINT "SolicitudContacto_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: Taller Taller_creadoPor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Taller"
    ADD CONSTRAINT "Taller_creadoPor_fkey" FOREIGN KEY ("creadoPor") REFERENCES public."Usuario"(id);


--
-- Name: ValidacionCuenta ValidacionCuenta_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."ValidacionCuenta"
    ADD CONSTRAINT "ValidacionCuenta_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- Name: Valoracion Valoracion_usuarioId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Valoracion"
    ADD CONSTRAINT "Valoracion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES public."Usuario"(id);


--
-- PostgreSQL database dump complete
--


