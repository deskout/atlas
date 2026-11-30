package dev.deskout.atlas.core.common.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Builder;
import lombok.Getter;

import java.util.List;
import java.util.Map;

/** Cuerpo de las respuestas de error. El mensaje va en castellano y se puede enseñar tal cual. */
@Getter
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ErrorResponse {
    private int status;
    private String message;
    private String path;
    private String errorCode;
    private Map<String, List<String>> fieldErrors;
}
