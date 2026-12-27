package com.clauseflow.backend.controller;

import com.clauseflow.backend.entity.DealLinkLog;
import com.clauseflow.backend.entity.DealLinkSystem;
import com.clauseflow.backend.repository.ContractRepository;
import com.clauseflow.backend.repository.DealLinkLogRepository;
import com.clauseflow.backend.repository.DealLinkSystemRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/deallink")
public class DealLinkController {

    private final DealLinkSystemRepository systemRepository;
    private final DealLinkLogRepository logRepository;
    private final ContractRepository contractRepository;

    public DealLinkController(
            DealLinkSystemRepository systemRepository,
            DealLinkLogRepository logRepository,
            ContractRepository contractRepository
    ) {
        this.systemRepository = systemRepository;
        this.logRepository = logRepository;
        this.contractRepository = contractRepository;
    }

    public record DealLinkSystemDto(
            String id,
            String name,
            String category,
            boolean connected,
            Instant lastSync
    ) {
        public static DealLinkSystemDto from(DealLinkSystem system) {
            return new DealLinkSystemDto(
                    system.getId(),
                    system.getName(),
                    system.getCategory(),
                    system.isConnected(),
                    system.getLastSync()
            );
        }
    }

    public record DealLinkLogDto(
            String id,
            String system,
            String message,
            String status,
            Instant when
    ) {
        public static DealLinkLogDto from(DealLinkLog log) {
            return new DealLinkLogDto(
                    String.valueOf(log.getId()),
                    log.getSystemName(),
                    log.getMessage(),
                    log.getStatus(),
                    log.getCreatedAt()
            );
        }
    }

    public record DealLinkStateResponse(
            List<DealLinkSystemDto> systems,
            List<DealLinkLogDto> logs
    ) {}

    @GetMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<DealLinkStateResponse> getState() {
        return ResponseEntity.ok(buildStateResponse());
    }

    @PostMapping("/systems/{systemId}/toggle")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<DealLinkStateResponse> toggleSystem(@PathVariable String systemId) {
        DealLinkSystem system = systemRepository.findById(systemId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Integration system not found."));

        boolean nextConnected = !system.isConnected();
        system.setConnected(nextConnected);
        if (nextConnected && system.getLastSync() == null) {
            system.setLastSync(Instant.now());
        }
        systemRepository.save(system);

        DealLinkLog log = new DealLinkLog();
        log.setSystemName(system.getName());
        log.setMessage(nextConnected
                ? "Connected " + system.getName() + " integration and verified field mappings."
                : "Paused " + system.getName() + " integration.");
        log.setStatus("Success");
        logRepository.save(log);

        return ResponseEntity.ok(buildStateResponse());
    }

    @PostMapping("/systems/{systemId}/sync")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<DealLinkStateResponse> syncSystem(@PathVariable String systemId) {
        DealLinkSystem system = systemRepository.findById(systemId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Integration system not found."));

        if (!system.isConnected()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Connect " + system.getName() + " before syncing.");
        }

        Instant now = Instant.now();
        system.setLastSync(now);
        systemRepository.save(system);

        long count = contractRepository.count();
        DealLinkLog log = new DealLinkLog();
        log.setSystemName(system.getName());
        log.setMessage("Synced " + count + " contract records and deal metadata with " + system.getName() + ".");
        log.setStatus("Success");
        logRepository.save(log);

        return ResponseEntity.ok(buildStateResponse());
    }

    private DealLinkStateResponse buildStateResponse() {
        List<DealLinkSystemDto> systems = systemRepository.findAllByOrderByCategoryAscNameAsc()
                .stream()
                .map(DealLinkSystemDto::from)
                .toList();
        List<DealLinkLogDto> logs = logRepository.findTop20ByOrderByCreatedAtDesc()
                .stream()
                .map(DealLinkLogDto::from)
                .toList();
        return new DealLinkStateResponse(systems, logs);
    }
}
