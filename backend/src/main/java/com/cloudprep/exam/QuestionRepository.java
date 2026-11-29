package com.cloudprep.exam;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface QuestionRepository extends JpaRepository<Question, Long> {

    List<Question> findByMockTestIdOrderByOrderIndexAscIdAsc(Long mockTestId);

    long countByMockTestId(Long mockTestId);

    long countByMockTestCertificationId(Long certificationId);

    long countByDomainId(Long domainId);

    long countByMockTestIdAndDomainId(Long mockTestId, Long domainId);

    @Query("select coalesce(max(q.orderIndex), 0) from Question q where q.mockTest.id = :testId")
    int findMaxOrderIndex(@Param("testId") Long testId);

    /** Used when an admin removes a domain from a certification. */
    @Modifying
    @Query("update Question q set q.domain = null where q.domain.id = :domainId")
    int clearDomain(@Param("domainId") Long domainId);
}
