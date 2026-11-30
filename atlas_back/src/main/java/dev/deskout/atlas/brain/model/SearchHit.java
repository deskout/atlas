package dev.deskout.atlas.brain.model;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class SearchHit {
    private final BrainNode.Type type;
    private final String name;
    private final String path;
    /** Trozo del texto alrededor de la primera coincidencia (vacío si solo coincide el nombre) */
    private final String snippet;
}
