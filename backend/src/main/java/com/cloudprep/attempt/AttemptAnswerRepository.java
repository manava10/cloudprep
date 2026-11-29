package com.cloudprep.attempt;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface AttemptAnswerRepository extends JpaRepository<AttemptAnswer, Long> {

    List<AttemptAnswer> findByQuestionId(Long questionId);

    /** One query for saving/checking a single answer: the answer row, its attempt and its question. */
    @Query("select aa from AttemptAnswer aa join fetch aa.attempt a join fetch aa.question q "
            + "where a.id = :attemptId and q.id = :questionId")
    Optional<AttemptAnswer> findInAttempt(@Param("attemptId") Long attemptId, @Param("questionId") Long questionId);
}
