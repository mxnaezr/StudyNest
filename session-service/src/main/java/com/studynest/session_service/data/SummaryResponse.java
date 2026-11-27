package com.studynest.session_service.data;

import java.util.List;

public record SummaryResponse(long totalMinutes, long sessionCount,
                              List<SubjectMinutes> bySubject, List<DayMinutes> byDay) {
}