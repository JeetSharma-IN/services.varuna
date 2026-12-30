package com.varuna.os.cms;
import org.springframework.data.jpa.repository.JpaRepository;import java.util.List;import java.util.UUID;
public interface NavigationRepository extends JpaRepository<NavigationItem,UUID>{List<NavigationItem> findAllByVisibleTrueOrderBySortOrderAsc();List<NavigationItem> findAllByOrderBySortOrderAsc();}
