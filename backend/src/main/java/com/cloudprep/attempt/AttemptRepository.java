package com.cloudprep.attempt;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface AttemptRepository extends JpaRepository<Attempt, Long> {

    /** Loads an attempt with all its answers and their questions in one query (instead of 1 + N). */
    @Query("select distinct a from Attempt a left join fetch a.answers aa left join fetch aa.question "
            + "where a.id = :id")
    Optional<Attempt> findWithAnswers(@Param("id") Long id);

    Optional<Attempt> findFirstByUserIdAndMockTestIdAndModeAndStatusOrderByStartedAtDesc(
            Long userId, Long mockTestId, AttemptMode mode, AttemptStatus status);

    List<Attempt> findByUserIdOrderByStartedAtDesc(Long userId);

    List<Attempt> findByUserIdAndMockTestIdOrderByStartedAtDesc(Long userId, Long mockTestId);

    List<Attempt> findByMockTestId(Long mockTestId);

    long countByMockTestId(Long mockTestId);

    long countByUserId(Long userId);

    long countByStatus(AttemptStatus status);

    List<Attempt> findTop10ByStatusOrderBySubmittedAtDesc(AttemptStatus status);

    @Query("select avg(a.scorePercent) from Attempt a where a.status = com.cloudprep.attempt.AttemptStatus.SUBMITTED")
    Double averageScore();

    @Query("select count(a) from Attempt a where a.mockTest.certification.id = :certId")
    long countByCertificationId(@Param("certId") Long certId);
}
