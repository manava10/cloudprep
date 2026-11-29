package com.cloudprep.exam;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MockTestRepository extends JpaRepository<MockTest, Long> {

    List<MockTest> findByCertificationIdOrderByIdAsc(Long certificationId);

    List<MockTest> findByCertificationIdAndPublishedTrueOrderByIdAsc(Long certificationId);

    long countByCertificationId(Long certificationId);

    long countByCertificationIdAndPublishedTrue(Long certificationId);
}
