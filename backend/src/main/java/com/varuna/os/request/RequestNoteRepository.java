package com.varuna.os.request;import org.springframework.data.jpa.repository.JpaRepository;import java.util.List;import java.util.UUID;
public interface RequestNoteRepository extends JpaRepository<RequestNote,UUID>{List<RequestNote> findByRequestIdAndCustomerVisibleTrueOrderByCreatedAtAsc(UUID id);List<RequestNote> findByRequestIdOrderByCreatedAtAsc(UUID id);}
