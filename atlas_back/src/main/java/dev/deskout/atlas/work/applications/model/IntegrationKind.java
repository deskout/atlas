package dev.deskout.atlas.work.applications.model;

/** Cómo se comunican dos aplicaciones */
public enum IntegrationKind {
    REST,
    SOAP,
    QUEUE,
    DATABASE,
    FILE,
    OTHER
}
